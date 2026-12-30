// Docker olmadan yerel deneme sunucusu: PostgREST + basit giriş taklidi. Yalnız geliştirme içindir.
// PGURL ve POSTGREST (programın yolu) ortam değişkenleriyle çalışır. Her açılışta veritabanını sıfırlar.
import { createServer, request } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';
import { deliver } from '../supabase/functions/push/messages.ts';

const admin = process.env.PGURL ?? 'postgres://postgres@127.0.0.1:54329/postgres';
const url = new URL(admin); url.pathname = '/pomadio_dev';
const secret = 'yerel-deneme-anahtari-en-az-32-karakter';
const c = new pg.Client(admin); await c.connect();
await c.query('drop database if exists pomadio_dev with (force)'); await c.query('create database pomadio_dev'); await c.end();
const db = new pg.Client(url.href); await db.connect();
const root = new URL('../', import.meta.url);
await db.query(readFileSync(new URL('tests/supabase-taklidi.sql', root), 'utf8'));
for (const f of readdirSync(new URL('supabase/migrations/', root)).sort()) await db.query(readFileSync(new URL(`supabase/migrations/${f}`, root), 'utf8'));

const rest = spawn(process.env.POSTGREST ?? 'postgrest', [], { stdio: 'inherit', env: { ...process.env,
  PGRST_DB_URI: url.href, PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: secret, PGRST_SERVER_PORT: '54332', PGRST_LOG_LEVEL: 'error' } });
process.on('exit', () => rest.kill());
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit());

// Bildirimler gerçek telefona gitmez: burada toplanır, denemeler /bildirimler adresinden okur
const pushed = [];
const beat = async () => {
  try {
    await db.query('select private.push_tick()');
    await deliver({
      claim: async () => (await db.query('select *, local_day::text, today::text from push_claim()')).rows.map((x) => ({ ...x, id: Number(x.id) })),
      done: async (a, b) => { await db.query('select push_done($1, $2)', [a, b]); },
      post: async (m) => { pushed.push(...m); return m.map(() => ({ status: 'ok' })); },
    });
  } catch (e) { console.error('bildirim', e.message); }
  setTimeout(beat, 700);
};
beat();

const users = new Map();
const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
const session = (u) => {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, role: 'authenticated', email: u.email, exp: Math.floor(Date.now() / 1000) + 86400 })}`;
  return { access_token: `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`, token_type: 'bearer', expires_in: 86400, refresh_token: u.id, user: { id: u.id, email: u.email, aud: 'authenticated', role: 'authenticated' } };
};
createServer(async (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, prefer, x-client-info, accept-profile, content-profile, x-supabase-api-version', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  const send = (code, body) => res.writeHead(code, { ...cors, 'content-type': 'application/json' }).end(JSON.stringify(body));
  if (req.url === '/bildirimler') return send(200, pushed);
  if (req.url.startsWith('/rest/v1')) {
    const headers = { ...req.headers, host: '127.0.0.1' };
    if (headers.authorization === 'Bearer yerel') delete headers.authorization;
    return req.pipe(request({ port: 54332, host: '127.0.0.1', path: req.url.slice(8) || '/', method: req.method, headers }, (r) => {
      res.writeHead(r.statusCode, { ...r.headers, ...cors }); r.pipe(res);
    }).on('error', () => send(502, { message: 'rest' })));
  }
  let raw = ''; for await (const x of req) raw += x;
  const b = raw ? JSON.parse(raw) : {};
  if (req.url.startsWith('/auth/v1/signup')) {
    if (users.has(b.email)) return send(422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
    const u = { id: randomUUID(), email: b.email, password: b.password };
    await db.query('insert into auth.users (id, raw_user_meta_data) values ($1, $2)', [u.id, b.data ?? {}]);
    users.set(b.email, u); return send(200, session(u));
  }
  if (req.url.startsWith('/auth/v1/token')) {
    const u = b.refresh_token ? [...users.values()].find((x) => x.id === b.refresh_token) : users.get(b.email);
    if (!u || (!b.refresh_token && u.password !== b.password)) return send(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    return send(200, session(u));
  }
  if (req.url.startsWith('/auth/v1/logout')) return res.writeHead(204, cors).end();
  send(404, { message: 'yok' });
}).listen(54331, () => console.log('hazır: http://127.0.0.1:54331'));
