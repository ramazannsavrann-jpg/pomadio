// Supabase işlevi: sıradaki bildirimleri Expo üzerinden gönderir. Yalnız zamanlayıcı çağırabilir (PUSH_KEY).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { deliver, type Queued } from './messages.ts';

const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`${k} eksik`); return v; };
const key = env('PUSH_KEY');
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.headers.get('x-push-key') !== key) return new Response('yetkisiz', { status: 401 });
  try {
    const sent = await deliver({
      claim: async () => { const { data, error } = await db.rpc('push_claim'); if (error) throw error; return data as Queued[]; },
      done: async (p_sent, p_gone) => { const { error } = await db.rpc('push_done', { p_sent, p_gone }); if (error) throw error; },
      post: async (messages) => {
        const r = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(messages) });
        if (!r.ok) throw new Error(`Expo ${r.status}`);
        return (await r.json()).data;
      },
    });
    return Response.json({ sent });
  } catch (e) {
    console.error(e); // sıradakiler 2 dakika sonra yeniden denenir
    return new Response('gonderilemedi', { status: 502 });
  }
});
