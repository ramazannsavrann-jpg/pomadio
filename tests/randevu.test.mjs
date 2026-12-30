import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';
import { deliver, message } from '../supabase/functions/push/messages.ts';

const URL_ADMIN = process.env.TEST_DATABASE_URL ?? 'postgres://postgres@127.0.0.1:54329/postgres';
const dbName = 'pomadio_test';
const url = new URL(URL_ADMIN);
url.pathname = `/${dbName}`;
let pool;

before(async () => {
  const admin = new pg.Client(URL_ADMIN);
  await admin.connect();
  await admin.query(`drop database if exists ${dbName} with (force)`);
  await admin.query(`create database ${dbName}`);
  await admin.end();
  pool = new pg.Pool({ connectionString: url.href, max: 60 });
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  await pool.query(read('./supabase-taklidi.sql'));
  const dir = new URL('../supabase/migrations/', import.meta.url);
  for (const f of readdirSync(dir).sort()) await pool.query(readFileSync(new URL(f, dir), 'utf8'));
});
after(() => pool.end());

const one = async (sql, args = []) => (await pool.query(sql, args)).rows[0];

/** Sorguyu uygulamadaki gibi, o kullanıcının yetkisiyle çalıştırır. */
async function as(user, sql, args = []) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
    await c.query(`set local role ${user ? 'authenticated' : 'anon'}`);
    const r = await c.query(sql, args);
    await c.query('commit');
    return r.rows;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
const fails = (promise, code) => assert.rejects(promise, (e) => {
  assert.equal(e.message, code);
  return true;
});
const denied = (promise) => assert.rejects(promise, (e) => e.code === '42501');

const newUser = async (name) =>
  (await one(`insert into auth.users (raw_user_meta_data) values (jsonb_build_object('full_name', $1::text)) returning id`, [name])).id;

const TZ = 'Europe/Istanbul';
/** Kurulumu bitmiş, müşteriye açık dükkan. Kurulumun kendisi ayrı testte denenir. */
const open = (id) => pool.query('update shops set setup_step = 5, published = true where id = $1 or owner_id = $1', [id]);
let owner, shop, elif, ayse, mehmet, cut, color, monday;

const hhmm = (d, tz = TZ) =>
  new Intl.DateTimeFormat('tr-TR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d);
const at = async (day, time, tz = TZ) =>
  (await one(`select ($1::date + $2::time) at time zone $3 as t`, [day, time, tz])).t;
const slots = async (service, day, staff = null) =>
  (await as(null, 'select * from free_slots($1, $2, $3, $4)', [shop, service, day, staff]));
const times = async (...a) => (await slots(...a)).map((r) => hhmm(r.starts_at));
const request = (user, starts, staff = null, service = cut) =>
  as(user, 'select * from request_appointment($1, $2, $3, $4)', [shop, service, starts, staff]).then((r) => r[0]);

beforeEach(async () => {
  await pool.query('truncate auth.users cascade');
  owner = await newUser('Elif Sahip');
  const s = (await as(owner, `select * from create_shop('Örnek Kuaför', 'both', 'tr', 'Antalya', 'Kumluca', $1, 'Elif')`, [TZ]))[0];
  shop = s.id;
  await open(shop);
  elif = (await one('select id from staff where shop_id = $1', [shop])).id;
  const add = async (n) => (await as(owner, 'insert into staff (shop_id, name) values ($1, $2) returning id', [shop, n]))[0].id;
  ayse = await add('Ayşe');
  mehmet = await add('Mehmet');
  cut = (await one(`select id from services where shop_id = $1 and code = 'm_cut'`, [shop])).id;
  color = (await one(`select id from services where shop_id = $1 and code = 'm_hair_color'`, [shop])).id;
  // en az 2 gün sonraki ilk Pazartesi: testler bugünün saatinden etkilenmez
  monday = (await one(`select d::date::text as d from generate_series(current_date + 2, current_date + 9, interval '1 day') d where extract(isodow from d) = 1`)).d;
});

test('dükkan açılınca saatler, mola ve yaygın hizmetler hazır gelir', async () => {
  const n = await one(`select count(*)::int n, count(*) filter (where audience = 'women')::int w from services where shop_id = $1`, [shop]);
  assert.deepEqual(n, { n: 15, w: 9 });
  assert.equal((await one('select slug from shops where id = $1', [shop])).slug, 'ornek-kuafor');
  await fails(as(owner, `select create_shop('İkinci', 'men', 'TR', 'A', 'B', $1, 'E')`, [TZ]), 'shop_exists');
});

test('40 dakikalık saç: öğle arasına ve kapanışa taşmaz', async () => {
  const t = await times(cut, monday, elif);
  assert.deepEqual(t, ['09:00', '09:40', '10:20', '11:00', '11:40', '12:20', '14:00', '14:40',
    '15:20', '16:00', '16:40', '17:20', '18:00', '18:40', '19:20']);
});

test('süre değişince saatler değişir, çalışana özel süre geçerlidir', async () => {
  await as(owner, 'update services set minutes = 30 where id = $1', [cut]);
  assert.deepEqual((await times(cut, monday, elif)).slice(0, 3), ['09:00', '09:30', '10:00']);
  await as(owner, 'insert into staff_minutes values ($1, $2, $3, 60)', [shop, cut, mehmet]);
  assert.deepEqual((await times(cut, monday, mehmet)).slice(0, 3), ['09:00', '10:00', '11:00']);
  assert.deepEqual((await times(cut, monday, elif)).slice(0, 2), ['09:00', '09:30']);
});

test('kapalı gün, izin ve çalışana özel saat', async () => {
  const sunday = (await one(`select ($1::date + 6)::text d`, [monday])).d;
  assert.deepEqual(await times(cut, sunday), []);
  await as(owner, `insert into time_off (shop_id, staff_id, during) values ($1, $2, tstzrange($3, $4))`,
    [shop, elif, await at(monday, '09:00'), await at(monday, '18:00')]);
  assert.deepEqual(await times(cut, monday, elif), ['18:00', '18:40', '19:20']);
  await as(owner, 'update staff set custom_hours = true where id = $1', [mehmet]);
  await as(owner, `insert into work_hours (shop_id, staff_id, weekday, opens, closes) values ($1, $2, 1, '12:00', '14:00')`, [shop, mehmet]);
  assert.deepEqual(await times(cut, monday, mehmet), ['12:00', '12:40', '13:20']);
});

test('çalışan başta bütün hizmetleri verir, dükkan sahibi seçince yalnız seçilenleri verir', async () => {
  const who = async () => new Set((await slots(color, monday)).map((r) => r.staff_id));
  assert.equal((await who()).size, 3);
  await as(owner, 'select set_staff_services($1, $2)', [elif, [cut]]);
  assert.deepEqual(await who(), new Set([ayse, mehmet]));
  assert.ok((await times(cut, monday, elif)).length > 0);
  await as(owner, 'select set_staff_services($1, $2)', [mehmet, []]);
  assert.deepEqual(await who(), new Set([ayse]));
  await fails(as(await newUser('Yabancı'), 'select set_staff_services($1, null)', [elif]), 'not_found');
  const page = (await as(null, `select shop_page('ornek-kuafor') p`))[0].p;
  assert.deepEqual(page.services.find((s) => s.id === color).staff, [ayse]);
  await fails(request(await newUser('A'), await at(monday, '09:00'), elif, color), 'slot_taken');
  await as(owner, 'select set_staff_services($1, null)', [elif]);
  assert.deepEqual(await who(), new Set([ayse, elif]));
  // kimsenin vermediği hizmet müşteriye gösterilmez
  await as(owner, 'select set_staff_services($1, $2)', [elif, [cut]]);
  await as(owner, 'select set_staff_services($1, $2)', [ayse, [cut]]);
  const last = (await as(null, `select shop_page('ornek-kuafor') p`))[0].p;
  assert.deepEqual(last.services.map((s) => s.id), [cut]);
});

test('haftalık saatler tek seferde yazılır, hatalıysa eskisi kalır', async () => {
  const set = (h, b, staff = null) => as(owner, 'select set_hours($1, $2, $3, $4)', [shop, staff, JSON.stringify(h), JSON.stringify(b)]);
  await set([{ weekday: 1, opens: '10:00', closes: '12:00' }], []);
  assert.deepEqual(await times(cut, monday, elif), ['10:00', '10:40', '11:20']);
  await assert.rejects(set([{ weekday: 1, opens: '10:00', closes: '10:00' }], []));
  assert.equal((await times(cut, monday, elif)).length, 3);
  await set([{ weekday: 1, opens: '14:00', closes: '15:00' }], [], ayse);
  assert.deepEqual(await times(cut, monday, ayse), ['14:00']);
});

test('davet koduyla çalışan kendi hesabını bağlar, kod bir kez kullanılır', async () => {
  const u = await newUser('Ayşe');
  const code = (await as(owner, 'select create_staff_invite($1) c', [ayse]))[0].c;
  await fails(as(u, `select accept_staff_invite('YANLIS')`), 'invite_invalid');
  await as(u, 'select accept_staff_invite($1)', [code.toLowerCase()]);
  assert.equal((await as(u, 'select id from shops')).length, 1);
  await fails(as(await newUser('X'), 'select accept_staff_invite($1)', [code]), 'invite_invalid');
  await denied(as(owner, 'select * from staff_invites'));
});

test('kuaför günlük liste ve bekleyen istekler', async () => {
  const m = await newUser('Deniz');
  await as(m, `update profiles set phone = '0555' where id = $1`, [m]);
  const a = await request(m, await at(monday, '09:40'), ayse);
  await as(owner, 'select add_manual_appointment($1, $2, $3, $4)', [elif, cut, `${monday} 09:00`, 'Tel']);
  const wait = await as(owner, 'select id, starts, ends, customer_phone from agenda($1)', [shop]);
  assert.deepEqual(wait, [{ id: a.id, starts: '09:40', ends: '10:20', customer_phone: '0555' }]);
  const day = await as(owner, 'select starts, staff_name, status from agenda($1, $2)', [shop, monday]);
  assert.deepEqual(day, [{ starts: '09:00', staff_name: 'Elif', status: 'approved' }, { starts: '09:40', staff_name: 'Ayşe', status: 'pending' }]);
  const u = await newUser('Ayşe');
  await pool.query('update staff set user_id = $1 where id = $2', [u, ayse]);
  assert.deepEqual(await as(u, 'select starts, customer_phone from agenda($1, $2)', [shop, monday]), [{ starts: '09:40', customer_phone: null }]);
  await fails(as(m, 'select * from agenda($1)', [shop]), 'not_found');
});

test('gece yarısını geçen mesai', async () => {
  await as(owner, `update work_hours set opens = '22:00', closes = '01:00' where shop_id = $1 and weekday = 1`, [shop]);
  assert.deepEqual(await times(cut, monday, elif), ['22:00', '22:40', '23:20', '00:00']);
  const midnight = (await slots(cut, monday, elif)).at(-1).starts_at;
  assert.equal((await request(await newUser('Gece'), midnight, elif)).status, 'pending');
});

test('yaz saati değişen ülkede yerel saat korunur', async () => {
  await as(owner, `update shops set timezone = 'Europe/Berlin' where id = $1`, [shop]);
  await pool.query(`update shops set active_until = '2028-01-01' where id = $1`, [shop]);
  // Almanya'da saat 28 Mart 2027 Pazar ileri alınır
  for (const day of ['2027-03-27', '2027-03-29']) {
    const r = await pool.query(`select * from private.slots($1, $2, $3, $4, '2027-03-20 08:00+00')`, [shop, cut, day, elif]);
    assert.equal(hhmm(r.rows[0].starts_at, 'Europe/Berlin'), '09:00');
  }
});

test('bugün için geçmiş saat ve 30 dakikadan yakın saat çıkmaz', async () => {
  const r = await pool.query(`select * from private.slots($1, $2, $3, $4, $5)`,
    [shop, cut, monday, elif, await at(monday, '15:07')]);
  assert.equal(hhmm(r.rows[0].starts_at), '15:40');
});

test('istek, onay ve yetkiler', async () => {
  const musteri = await newUser('Müşteri A');
  const baska = await newUser('Başkası');
  const a = await request(musteri, await at(monday, '09:40'), elif);
  assert.equal(a.status, 'pending');
  assert.ok(!(await times(cut, monday, elif)).includes('09:40'));
  await fails(as(baska, 'select decide_appointment($1, true)', [a.id]), 'not_found');
  await fails(as(musteri, 'select decide_appointment($1, true)', [a.id]), 'not_found');
  const [d] = await as(owner, 'select * from decide_appointment($1, true)', [a.id]);
  assert.equal(d.status, 'approved');
  await fails(as(owner, 'select decide_appointment($1, false)', [a.id]), 'already_decided');
  const ev = await as(owner, 'select status from appointment_events where appointment_id = $1 order by id', [a.id]);
  assert.deepEqual(ev.map((e) => e.status), ['pending', 'approved']);
});

test('reddedilen ve iptal edilen saat yeniden açılır', async () => {
  const m = await newUser('M');
  const t = await at(monday, '10:20');
  const a = await request(m, t, elif);
  await as(owner, 'select decide_appointment($1, false)', [a.id]);
  const b = await request(m, t, elif);
  await as(m, 'select cancel_appointment($1)', [b.id]);
  assert.ok((await times(cut, monday, elif)).includes('10:20'));
});

test('yanıtsız isteğin süresi dolunca saat açılır, geç onay kabul edilmez', async () => {
  const t = await at(monday, '11:00');
  const a = await request(await newUser('M'), t, elif);
  await pool.query(`update appointments set respond_by = now() - interval '1 minute' where id = $1`, [a.id]);
  assert.ok((await times(cut, monday, elif)).includes('11:00'));
  await fails(as(owner, 'select decide_appointment($1, true)', [a.id]), 'request_expired');
  await request(await newUser('N'), t, elif);
  assert.equal((await one('select status from appointments where id = $1', [a.id])).status, 'expired');
});

test('yanıt süresi: açıkken 15 dakika, kapalıyken açılıştan 1 saat sonra', async () => {
  const dl = async (starts, now) => (await one('select private.respond_deadline($1, $2, $3) d', [elif, starts, now])).d;
  const later = await at(monday, '18:00');
  assert.equal(hhmm(await dl(later, await at(monday, '10:00'))), '10:15');
  assert.equal(hhmm(await dl(later, await at(monday, '02:00'))), '10:00');
  assert.equal(hhmm(await dl(await at(monday, '09:40'), await at(monday, '02:00'))), '09:10');
});

test('bir müşteri en çok 2 bekleyen istek açar, eş zamanlı denese bile', async () => {
  const m = await newUser('Hızlı');
  const ts = await Promise.all(['09:00', '09:40', '10:20', '11:00', '11:40'].map((x) => at(monday, x)));
  const r = await Promise.allSettled(ts.map((t) => request(m, t, elif)));
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 2);
  assert.ok(r.filter((x) => x.status === 'rejected').every((x) => x.reason.message === 'too_many_pending'));
});

test('50 kişi aynı çalışanın aynı saatine basar, yalnız biri alır', async () => {
  const t = await at(monday, '14:00');
  const users = await Promise.all(Array.from({ length: 50 }, (_, i) => newUser(`Kişi ${i}`)));
  const r = await Promise.allSettled(users.map((u) => request(u, t, elif)));
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1);
  assert.deepEqual([...new Set(r.filter((x) => x.status === 'rejected').map((x) => x.reason.message))], ['slot_taken']);
});

test('50 kişi "fark etmez" der, 3 çalışan varsa 3 kişi alır', async () => {
  const t = await at(monday, '14:00');
  const users = await Promise.all(Array.from({ length: 50 }, (_, i) => newUser(`Kişi ${i}`)));
  const ok = (await Promise.allSettled(users.map((u) => request(u, t)))).filter((x) => x.status === 'fulfilled');
  assert.equal(ok.length, 3);
  assert.equal(new Set(ok.map((x) => x.value.staff_id)).size, 3);
});

test('"fark etmez" en az randevusu olan çalışana yazar', async () => {
  for (const [s, h] of [[elif, '09:00'], [ayse, '09:00']])
    await as(owner, 'select add_manual_appointment($1, $2, $3, $4)', [s, cut, `${monday} ${h}`, 'Tel']);
  assert.equal((await request(await newUser('M'), await at(monday, '14:00'))).staff_id, mehmet);
});

test('elle randevu: saat dolar, aynı telefon aynı müşteri sayılır, çakışma engellenir', async () => {
  const add = async (h, tel) => (await as(owner, 'select * from add_manual_appointment($1, $2, $3, $4, $5)',
    [elif, cut, `${monday} ${h}`, 'Hasan', tel]))[0];
  const a = await add('09:00', '0532 111 22 33');
  const b = await add('20:30', '05321112233');
  assert.equal(a.customer_id, b.customer_id);
  await fails(add('09:20', null), 'slot_taken');
  assert.equal((await times(cut, monday, elif))[0], '09:40');
});

test('müşteri son 1 saatte iptal edemez, kuaför edebilir', async () => {
  const m = await newUser('M');
  const a = await request(m, await at(monday, '09:00'), elif);
  await as(owner, 'select decide_appointment($1, true)', [a.id]);
  await pool.query(`update appointments set during = tstzrange(now() + interval '30 min', now() + interval '70 min') where id = $1`, [a.id]);
  await fails(as(m, 'select cancel_appointment($1)', [a.id]), 'too_late_to_cancel');
  assert.equal((await as(owner, 'select * from cancel_appointment($1)', [a.id]))[0].status, 'cancelled');
});

test('uzun süredir gelmeyenler', async () => {
  const add = async (name, days, status = 'done') => {
    const c = (await one('insert into customers (shop_id, name) values ($1, $2) returning id', [shop, name])).id;
    const put = (d, s) => pool.query(`insert into appointments (shop_id, staff_id, service_id, customer_id, customer_name, during, status, source)
      values ($1, $2, $3, $4, $5, tstzrange(now() - make_interval(days => $6), now() - make_interval(days => $6) + interval '1 min'), $7, 'manual')`,
      [shop, elif, cut, c, name, d, s]);
    await put(days, status);
    return { c, put };
  };
  await add('Eski', 62);
  await add('Yeni', 21);
  const x = await add('Gelmedi', 50);
  await x.put(5, 'no_show');
  const y = await add('Randevulu', 45);
  await y.put(-3, 'approved');
  const z = await add('Taşındı', 90);
  await as(owner, 'update customers set hidden_from_inactive = true where id = $1', [z.c]);
  const list = async (n) => (await as(owner, 'select name, days_ago from inactive_customers($1, $2)', [shop, n])).map((r) => `${r.name} ${r.days_ago}`);
  assert.deepEqual(await list(null), ['Eski 62', 'Gelmedi 50']);
  assert.deepEqual(await list(60), ['Eski 62']);
  await as(owner, 'update shops set inactive_days = 20 where id = $1', [shop]);
  assert.deepEqual(await list(null), ['Eski 62', 'Gelmedi 50', 'Yeni 21']);
  await fails(as(await newUser('Yabancı'), 'select * from inactive_customers($1)', [shop]), 'not_found');
});

test('arama kadın ve erkek ayrımına uyar, kapalı dükkanı göstermez', async () => {
  const o2 = await newUser('B');
  await as(o2, `select create_shop('Işık Berber', 'men', 'TR', 'Antalya', 'Kumluca', $1, 'B')`, [TZ]);
  await open(o2);
  const find = async (aud, q = null) => (await as(null, `select name from search_shops($1, 'TR', 'Antalya', 'Kumluca', $2)`, [aud, q])).map((r) => r.name);
  assert.deepEqual(await find('men'), ['Işık Berber', 'Örnek Kuaför']);
  assert.deepEqual(await find('women'), ['Örnek Kuaför']);
  assert.deepEqual(await find('men', 'ISIK'), ['Işık Berber']);
  await pool.query(`update shops set active_until = now() - interval '1 day' where id = $1`, [shop]);
  assert.deepEqual(await find('women'), []);
  assert.deepEqual(await times(cut, monday), []);
  await fails(request(await newUser('M'), await at(monday, '09:00'), elif), 'shop_closed');
});

test('bir dükkan başka dükkanın verisini göremez ve değiştiremez', async () => {
  const m = await newUser('Müşteri');
  await request(m, await at(monday, '09:00'), elif);
  const o2 = await newUser('Rakip');
  await as(o2, `select create_shop('Rakip', 'men', 'TR', 'Antalya', 'Kumluca', $1, 'R')`, [TZ]);
  await open(o2);
  for (const t of ['staff', 'services', 'work_hours', 'breaks', 'customers', 'appointments'])
    assert.equal((await as(o2, `select 1 from ${t} where shop_id = $1`, [shop])).length, 0, t);
  assert.equal((await as(o2, `update services set minutes = 5 where id = $1 returning id`, [cut])).length, 0);
  await denied(as(o2, `insert into breaks (shop_id, starts, ends) values ($1, '10:00', '11:00')`, [shop]));
  // müşteri yalnız kendi randevusunu görür, müşteri kartını ve notu görmez
  assert.equal((await as(m, 'select 1 from appointments')).length, 1);
  assert.equal((await as(m, 'select 1 from customers')).length, 0);
  // girişsiz kişi hiçbir tabloyu okuyamaz
  for (const t of ['shops', 'staff', 'customers', 'appointments', 'profiles']) await denied(as(null, `select 1 from ${t}`));
});

test('çalışan yalnız kendi takvimini görür, telefonları ve ayarları değiştiremez', async () => {
  const u = await newUser('Ayşe');
  await pool.query('update staff set user_id = $1 where id = $2', [u, ayse]);
  const a = await request(await newUser('M1'), await at(monday, '09:00'), ayse);
  const b = await request(await newUser('M2'), await at(monday, '09:00'), elif);
  assert.deepEqual((await as(u, 'select id from appointments')).map((r) => r.id), [a.id]);
  assert.equal((await as(u, 'select 1 from customers')).length, 0);
  assert.equal((await as(u, 'update shops set name = $1 returning id', ['X'])).length, 0);
  assert.equal((await as(u, 'select * from decide_appointment($1, true)', [a.id]))[0].status, 'approved');
  await fails(as(u, 'select decide_appointment($1, true)', [b.id]), 'not_found');
});

test('sahip aboneliğini uzatamaz, randevu tablosuna elle yazılamaz, iç fonksiyonlar kapalı', async () => {
  await denied(as(owner, `update shops set active_until = '2099-01-01' where id = $1`, [shop]));
  await denied(as(owner, `update staff set user_id = $1`, [owner]));
  await denied(as(owner, `update appointments set status = 'approved'`));
  await denied(as(owner, `select private.sweep()`));
  await denied(as(null, `select request_appointment($1, $2, now())`, [shop, cut]));
  await denied(as(null, `select create_shop('a', 'men', 'TR', 'a', 'b', 'UTC', 'c')`));
});

test('engellenen müşteri istek gönderemez, adı olmayan önce adını yazar', async () => {
  const m = await newUser('Kötü');
  const a = await request(m, await at(monday, '09:00'), elif);
  await as(owner, 'update customers set blocked = true where id = $1', [a.customer_id]);
  await fails(request(m, await at(monday, '09:40'), elif), 'blocked');
  await fails(request(await newUser(''), await at(monday, '09:40'), elif), 'name_required');
});

test('gelmedi işareti yalnız saati gelen randevuya konur', async () => {
  const a = await request(await newUser('M'), await at(monday, '09:00'), elif);
  await as(owner, 'select decide_appointment($1, true)', [a.id]);
  await fails(as(owner, 'select mark_no_show($1)', [a.id]), 'cannot_mark');
  await pool.query(`update appointments set during = tstzrange(now() - interval '2 hour', now() - interval '1 hour') where id = $1`, [a.id]);
  await pool.query('select private.sweep()');
  assert.equal((await one('select status from appointments where id = $1', [a.id])).status, 'done');
  assert.equal((await as(owner, 'select * from mark_no_show($1)', [a.id]))[0].status, 'no_show');
});

/** Biten randevu hazırlar, müşteri olarak puanlar. */
async function visit(staff, shopStars, staffStars) {
  const m = await newUser('Puan Veren');
  const a = await request(m, await at(monday, '09:00'), staff);
  await pool.query(`update appointments set status = 'done', during = tstzrange(now() - interval '2 hour', now() - interval '1 hour') where id = $1`, [a.id]);
  if (shopStars) await as(m, 'select rate_appointment($1, $2, $3)', [a.id, shopStars, staffStars]);
  return { m, a };
}

test('puan: yalnız biten randevunun müşterisi, bir kez, 1 ile 5 arası', async () => {
  const m = await newUser('Deniz');
  const a = await request(m, await at(monday, '09:00'), elif);
  await as(owner, 'select decide_appointment($1, true)', [a.id]);
  const rate = (u, s = 5, t = 4) => as(u, 'select rate_appointment($1, $2, $3)', [a.id, s, t]);
  await fails(rate(m), 'cannot_rate');
  await pool.query(`update appointments set during = tstzrange(now() - interval '2 hour', now() - interval '1 hour') where id = $1`, [a.id]);
  await fails(rate(await newUser('Başkası')), 'not_found');
  await fails(rate(m, 6), 'cannot_rate');
  await fails(rate(m, null), 'cannot_rate');
  await rate(m);
  await fails(rate(m), 'already_rated');
  await denied(rate(null));
  for (const u of [m, owner]) await denied(as(u, 'select * from ratings'));
  // gelmeyen ve 30 günü geçen puan veremez
  const x = await visit(ayse);
  await pool.query(`update appointments set status = 'no_show' where id = $1`, [x.a.id]);
  await fails(as(x.m, 'select rate_appointment($1, 1, 1)', [x.a.id]), 'cannot_rate');
  const y = await visit(mehmet);
  await pool.query(`update appointments set during = tstzrange(now() - interval '32 day', now() - interval '31 day') where id = $1`, [y.a.id]);
  await fails(as(y.m, 'select rate_appointment($1, 1, 1)', [y.a.id]), 'cannot_rate');
});

test('sahip kendi dükkanına puan veremez', async () => {
  const a = await request(owner, await at(monday, '09:00'), elif);
  await pool.query(`update appointments set status = 'done', during = tstzrange(now() - interval '2 hour', now() - interval '1 hour') where id = $1`, [a.id]);
  await fails(as(owner, 'select rate_appointment($1, 5, 5)', [a.id]), 'cannot_rate');
});

test('dükkan puanı 10 değerlendirmeden sonra görünür, çalışan puanını müşteri görmez', async () => {
  const page = async () => (await as(null, `select shop_page('ornek-kuafor') p`))[0].p;
  for (let i = 0; i < 9; i++) await visit(elif, 5, 4);
  assert.equal((await page()).score, null);
  assert.equal((await page()).votes, null);
  await visit(ayse, 1, 2);
  const p = await page();
  assert.equal(Number(p.score), 4.6);
  assert.equal(p.votes, 10);
  assert.deepEqual(Object.keys(p.staff[0]).sort(), ['id', 'name']);
  const scores = async (u) => new Map((await as(u, 'select * from scores($1)', [shop])).map((r) => [r.staff_id, r]));
  const all = await scores(owner);
  assert.equal(all.size, 4);
  assert.deepEqual([all.get(elif).votes, all.get(elif).score], [9, null]);
  await visit(elif, 5, 4);
  assert.equal(Number((await scores(owner)).get(elif).score), 4);
  const u = await newUser('Ayşe');
  await pool.query('update staff set user_id = $1 where id = $2', [u, ayse]);
  assert.deepEqual([...(await scores(u)).keys()], [null, ayse]);
  await fails(as(await newUser('Yabancı'), 'select * from scores($1)', [shop]), 'not_found');
});

test('günün boş aralıkları', async () => {
  const free = async (u, staff) => (await as(u, 'select * from free_ranges($1, $2)', [shop, monday]))
    .filter((r) => r.staff_id === staff).map((r) => `${r.starts}-${r.ends}`);
  assert.deepEqual(await free(owner, elif), ['09:00-13:00', '14:00-20:00']);
  await request(await newUser('M'), await at(monday, '09:40'), elif);
  assert.deepEqual(await free(owner, elif), ['09:00-09:40', '10:20-13:00', '14:00-20:00']);
  // başka çalışan boş olduğu için dükkanda boşluk sürer
  assert.deepEqual(await free(owner, null), ['09:00-13:00', '14:00-20:00']);
  const u = await newUser('Ayşe');
  await pool.query('update staff set user_id = $1 where id = $2', [u, ayse]);
  assert.deepEqual(await free(u, elif), []);
  await fails(as(await newUser('Yabancı'), 'select * from free_ranges($1, $2)', [shop, monday]), 'not_found');
});

test('kuaför listesi: fiyat, ilk üç boş saat, ilçe, hizmet ve ada göre', async () => {
  await as(owner, 'update services set price = 350 where id = $1', [cut]);
  const list = async (aud, o = {}) => as(null, 'select * from browse_shops($1, $2, $3, $4, $5, $6, $7)',
    [aud, 'TR', 'Antalya', o.district ?? null, o.code ?? 'm_cut', monday, o.q ?? null]);
  let [r] = await list('men');
  assert.deepEqual([r.name, Number(r.price), r.staff_count, r.score, r.times], ['Örnek Kuaför', 350, 3, null, ['09:00', '09:40', '10:20']]);
  for (const s of [elif, ayse, mehmet]) await request(await newUser('M'), await at(monday, '09:00'), s);
  [r] = await list('men');
  assert.deepEqual(r.times, ['09:40', '10:20', '11:00']);
  assert.equal((await list('men', { district: 'Kaş' })).length, 0);
  assert.equal((await list('men', { code: 'm_groom' })).length, 0, 'vermediği hizmet');
  assert.equal((await list('women', { code: 'm_cut' })).length, 0);
  assert.equal((await list('men', { q: 'ORNEK' })).length, 1);
  // bugün boş saati olmayan dükkan da görünür ama en altta
  const o2 = await newUser('Kapalı');
  await as(o2, `select create_shop('Aaa Berber', 'men', 'TR', 'Antalya', 'Kumluca', $1, 'K')`, [TZ]);
  await open(o2);
  await as(o2, `delete from work_hours`);
  assert.deepEqual((await list('men')).map((x) => [x.name, x.times.length]), [['Örnek Kuaför', 3], ['Aaa Berber', 0]]);
  await pool.query('update shops set published = false where id = $1', [shop]);
  assert.equal((await list('men')).length, 1);
});

test('müşteri yalnız kendi randevularını görür; iptal ve puan hakkı doğru', async () => {
  const m = await newUser('Deniz'), other = await newUser('Başka');
  const mine = (u, id = null) => as(u, 'select * from my_appointments($1)', [id]);
  const a = await request(m, await at(monday, '09:00'), elif);
  await as(owner, `update shops set address = 'Merkez Mah. 12', phone = '0500' where id = $1`, [shop]);
  let [r] = await mine(m);
  assert.deepEqual([r.status, r.starts, r.minutes, r.staff_name, r.address, r.can_cancel, r.can_rate], ['pending', '09:00', 40, 'Elif', 'Merkez Mah. 12', true, false]);
  assert.equal((await mine(other)).length, 0);
  assert.equal((await mine(other, a.id)).length, 0);
  await denied(mine(null));
  await pool.query(`update appointments set respond_by = now() where id = $1`, [a.id]);
  assert.deepEqual([(await mine(m))[0].status, (await mine(m))[0].can_cancel], ['expired', false]);
  await pool.query(`update appointments set status = 'approved', during = tstzrange(now() + interval '50 min', now() + interval '90 min') where id = $1`, [a.id]);
  assert.equal((await mine(m))[0].can_cancel, false, 'son 1 saat');
  await as(owner, 'update shops set cancel_minutes = 30 where id = $1', [shop]);
  assert.equal((await mine(m))[0].can_cancel, true);
  await pool.query(`update appointments set during = tstzrange(now() - interval '90 min', now() - interval '50 min') where id = $1`, [a.id]);
  assert.deepEqual([(await mine(m))[0].status, (await mine(m))[0].can_rate], ['done', true]);
  await as(m, 'select rate_appointment($1, 5, 5)', [a.id]);
  assert.equal((await mine(m))[0].can_rate, false);
});

test('ilk kurulum: 4 adım bitmeden dükkan görünmez, adım atlanamaz', async () => {
  const o2 = await newUser('Yeni Usta'), other = await newUser('Yabancı');
  const s = (await as(o2, `select * from create_shop('Yeni Berber', 'men', 'TR', 'Antalya', 'Kumluca', $1, 'Usta')`, [TZ]))[0];
  assert.deepEqual([s.setup_step, s.published], [0, false]);
  const step = (n, u = o2) => as(u, 'select complete_setup_step($1, $2) as n', [s.id, n]).then((r) => r[0].n);
  const seen = async () => (await as(null, `select shop_page($1) as p`, [s.slug]))[0].p !== null;
  const listed = async () => (await as(null, `select name from browse_shops('men', 'TR', 'Antalya', null, 'm_cut', $1, 'Yeni Berber')`, [monday])).length
    + (await as(null, `select name from search_shops('men', 'TR', 'Antalya', null, 'Yeni Berber')`)).length;

  await assert.rejects(as(o2, 'update shops set published = true where id = $1', [s.id]), (e) => e.constraint === 'shops_ready');
  await denied(as(o2, 'update shops set setup_step = 5 where id = $1', [s.id]));
  await fails(step(1, other), 'not_allowed');
  await denied(as(null, 'select complete_setup_step($1, 1)', [s.id]));
  await fails(step(2), 'setup_incomplete');
  await fails(step(4), 'setup_incomplete');
  assert.deepEqual([await step(1), await step(2), await step(3)], [1, 2, 3]);
  assert.equal(await step(1), 3, 'geri dönüp kaydetmek ilerlemeyi silmez');
  await fails(step(4), 'setup_incomplete');
  await as(o2, `update shops set address = ' ', phone = '0500' where id = $1`, [s.id]);
  await fails(step(4), 'setup_incomplete');
  assert.deepEqual([await seen(), await listed()], [false, 0]);

  await as(o2, `update shops set address = 'Merkez Mah. 12' where id = $1`, [s.id]);
  await as(o2, 'update services set active = false where shop_id = $1', [s.id]);
  await fails(step(4), 'setup_incomplete');
  await as(o2, 'update services set active = true where shop_id = $1', [s.id]);
  assert.equal(await step(4), 4);
  assert.deepEqual([await seen(), await listed()], [true, 2]);
  assert.equal(await step(5), 5);
  await as(o2, 'update shops set published = false where id = $1', [s.id]);
  await step(4);
  assert.equal(await seen(), false, 'sahibinin kapattığı dükkan kendiliğinden açılmaz');
});

test('dükkan konumu yol tarifine gider, yarım konum yazılamaz', async () => {
  await assert.rejects(as(owner, 'update shops set lat = 36.37 where id = $1', [shop]), (e) => e.constraint === 'shops_location');
  await as(owner, 'update shops set lat = 36.37, lng = 30.29 where id = $1', [shop]);
  const { slug } = await one('select slug from shops where id = $1', [shop]);
  const page = (await as(null, 'select shop_page($1) as p', [slug]))[0].p;
  const m = await newUser('Deniz');
  await request(m, await at(monday, '09:00'), elif);
  const [v] = await as(m, 'select lat, lng from my_appointments()');
  assert.deepEqual([page.lat, page.lng, v.lat, v.lng], [36.37, 30.29, 36.37, 30.29]);
});

// Bildirimler ---------------------------------------------------------------
const phone = async (user, name, set = '') => {
  const token = `ExponentPushToken[${name}]`;
  const d = (await as(user, `select * from register_device($1, 'ios')`, [token]))[0];
  if (set) await as(user, `update push_devices set ${set}`);
  return d;
};
const tick = () => pool.query('select private.push_tick()');
/** Gönderimi sahte Expo ile yapar; giden bildirimleri "telefon: başlık" diye döndürür. */
const pushes = async (post) => {
  const out = [];
  await deliver({
    claim: async () => (await pool.query('select * , local_day::text, today::text from push_claim()')).rows.map((r) => ({ ...r, id: Number(r.id) })),
    done: async (a, b) => { await pool.query('select push_done($1, $2)', [a, b]); },
    post: post ?? (async (m) => { out.push(...m); return m.map(() => ({ status: 'ok' })); }),
  });
  out.lines = out.map((m) => `${m.to.slice(18, -1)}: ${m.title}`).sort();
  return out;
};

test('bildirim: istek sahibine ve çalışanına, yanıt müşteriye gider', async () => {
  const m = await newUser('Deniz Yılmaz'), w = await newUser('Ayşe Hesap'), k = await newUser('Kemal Hesap');
  for (const [u, s] of [[w, ayse], [k, mehmet]]) {
    const code = (await as(owner, 'select create_staff_invite($1) c', [s]))[0].c;
    await as(u, 'select accept_staff_invite($1)', [code]);
  }
  await phone(owner, 'sahip'); await phone(w, 'ayse'); await phone(k, 'mehmet'); await phone(m, 'musteri');
  const a = await request(m, await at(monday, '09:00'), ayse);
  let out = await pushes();
  assert.deepEqual(out.lines, ['ayse: Yeni randevu isteği', 'sahip: Yeni randevu isteği']);
  assert.match(out[0].body, /^Deniz Yılmaz, saç\n.* 09:00, Ayşe\n\d\d:\d\d olmadan yanıtla$/);
  assert.deepEqual([out[0].categoryId, out[0].channelId, out[0].data], ['request', 'requests', { kind: 'request', id: a.id, day: monday }]);
  assert.ok(out[0].ttl <= 15 * 60 + 1 || out[0].ttl > 60);
  assert.equal((await pushes()).length, 0, 'aynı haber iki kez gitti');

  await as(owner, 'select decide_appointment($1, true)', [a.id]);
  out = await pushes();
  assert.deepEqual(out.lines, ['musteri: Örnek Kuaför onayladı']);
  assert.match(out[0].body, / 09:00, Ayşe ile saç$/);
  await as(m, 'select cancel_appointment($1)', [a.id]);
  assert.deepEqual((await pushes()).lines, ['ayse: Randevu iptal edildi', 'sahip: Randevu iptal edildi']);

  const b = await request(m, await at(monday, '10:20'), elif);
  await as(m, 'select cancel_appointment($1)', [b.id]);
  assert.equal((await pushes()).length, 0, 'geri çekilen istek hâlâ soruluyor');
  const c = await request(m, await at(monday, '11:00'), elif);
  await as(owner, 'select decide_appointment($1, true)', [c.id]);
  await as(owner, 'select cancel_appointment($1)', [c.id]);
  assert.deepEqual((await pushes()).lines, ['musteri: Kuaför randevunu iptal etti'], 'eski onay haberi elenmeli');
  const d = await request(m, await at(monday, '14:00'), elif);
  await as(owner, 'select decide_appointment($1, false)', [d.id]);
  assert.deepEqual((await pushes()).lines, ['musteri: Kuaför bu saati veremedi']);
  await as(owner, 'update shops set auto_approve = true where id = $1', [shop]);
  await request(m, await at(monday, '15:20'), elif);
  assert.deepEqual((await pushes()).lines, ['sahip: Yeni randevu']);
  // elle yazılan randevu kimseye haber göndermez
  await as(owner, `select add_manual_appointment($1, $2, $3::timestamp, 'Hasan')`, [elif, cut, `${monday} 18:00`]);
  assert.equal((await pushes()).length, 0);
});

test('bildirim: süre uyarısı, yanıtsız istek ve hatırlatma vakti', async () => {
  const m = await newUser('Deniz'), n = await newUser('Can');
  await phone(owner, 'sahip'); await phone(m, 'bir'); await phone(n, 'yarim', 'remind_minutes = 30');
  const a = await request(m, await at(monday, '09:00'), elif);
  await pushes(); await tick();
  assert.equal((await pushes()).length, 0, 'süre uyarısı erken');
  await pool.query(`update appointments set created_at = now() - interval '11 min', respond_by = now() + interval '4 min 30 s' where id = $1`, [a.id]);
  await tick(); await tick();
  assert.deepEqual((await pushes()).lines, ['sahip: Yanıt için 5 dakikan kaldı']);
  await pool.query(`update appointments set respond_by = now() where id = $1`, [a.id]);
  await tick();
  assert.deepEqual((await pushes()).lines, ['bir: Kuaförden yanıt gelmedi']);

  // ikisi de 58 dakika sonra: yalnız 1 saat isteyene hatırlatılır
  const book = async (u, staff, mins) => {
    const r = await request(u, await at(monday, '16:00'), staff);
    await as(owner, 'select decide_appointment($1, true)', [r.id]);
    await pool.query(`update appointment_events set created_at = now() - interval '3 hours' where appointment_id = $1`, [r.id]);
    await pool.query(`update appointments set during = tstzrange(now() + make_interval(mins => $2), now() + make_interval(mins => $2 + 40)) where id = $1`, [r.id, mins]);
    return r.id;
  };
  const x = await book(m, elif, 58), y = await book(n, ayse, 58);
  await pushes(); await tick();
  const out = await pushes();
  assert.deepEqual(out.lines, ['bir: 1 saat sonra randevun var']);
  assert.equal(out[0].categoryId, 'reminder');
  await tick();
  assert.equal((await pushes()).length, 0);
  await pool.query(`update appointments set during = tstzrange(now() + interval '29 min', now() + interval '69 min') where id = $1`, [y]);
  await tick();
  assert.deepEqual((await pushes()).lines, ['yarim: 30 dakika sonra randevun var']);
  // hatırlatma vaktinden sonra onaylanan ve hatırlatması kapalı olan
  await pool.query('delete from private.push_queue');
  await pool.query(`update appointment_events set created_at = now() where appointment_id = $1 and status = 'approved'`, [y]);
  await as(m, 'update push_devices set remind_minutes = 0');
  await tick();
  assert.equal((await pushes()).length, 0);
  assert.ok(x);
});

test('bildirim: ayar, izin, hesap değişimi ve gönderim hatası', async () => {
  const m = await newUser('Deniz'), other = await newUser('Başka');
  const d = await phone(owner, 'sahip', 'on_request = false');
  await request(m, await at(monday, '09:00'), elif);
  assert.equal((await pushes()).length, 0, 'kapatılan bildirim gitti');
  assert.equal((await as(other, 'select * from push_devices')).length, 0);
  assert.equal((await as(other, 'update push_devices set on_request = true returning id')).length, 0);
  await denied(as(other, `insert into push_devices (user_id, token, platform) values ($1, 'ExponentPushToken[x]', 'ios')`, [other]));
  await denied(as(owner, 'update push_devices set user_id = $1', [other]));
  await denied(as(null, 'select * from push_devices'));
  await denied(as(null, `select register_device('ExponentPushToken[x]', 'ios')`));
  for (const u of [owner, null]) {
    await denied(as(u, 'select push_claim()'));
    await denied(as(u, `select push_done('{}')`));
    await denied(as(u, 'select * from private.push_queue'));
    await denied(as(u, 'select private.push_tick()'));
  }
  await assert.rejects(as(owner, `select register_device('uydurma', 'ios')`), (e) => e.code === '23514');

  // aynı telefona başka hesapla girilince eski hesabın haberleri oraya düşmez
  const moved = await phone(other, 'sahip');
  assert.notEqual(moved.id, d.id);
  assert.equal(moved.on_request, true);
  assert.equal((await as(owner, 'select 1 from push_devices')).length, 0);

  // Expo hata verirse sırada kalır, 2 dakika sonra yeniden denenir; silinmiş uygulamanın kaydı düşer
  await phone(owner, 'eski'); await phone(owner, 'yeni');
  await request(m, await at(monday, '10:20'), elif);
  await assert.rejects(pushes(async () => { throw new Error('Expo 500'); }));
  assert.equal((await pushes()).length, 0);
  await pool.query(`update private.push_queue set claimed_at = now() - interval '3 min'`);
  await pushes(async (l) => l.map((x) => x.to.includes('eski') ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok' }));
  assert.deepEqual((await as(owner, 'select token from push_devices')).map((r) => r.token), ['ExponentPushToken[yeni]']);
  await pool.query(`update private.push_queue set claimed_at = now() - interval '3 min'`);
  assert.equal((await pushes()).length, 0);
  assert.equal(typeof message, 'function');
});
