// Müşteri tarafını baştan sona tarayıcıda dener. Önce: dev/sunucu.mjs açık ve apps/mobile/dist hazır olmalı.
import { createServer } from 'node:http';
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';
import pg from 'pg';
import { chromium } from 'playwright-core';
import { createClient } from '@supabase/supabase-js';

const dist = new URL('../apps/mobile/dist', import.meta.url).pathname;
const shots = process.env.SHOTS ?? '/tmp/pomadio-ekran';
mkdirSync(shots, { recursive: true });
const type = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.png': 'image/png' };
const web = createServer((q, r) => {
  const p = join(dist, decodeURIComponent(q.url.split('?')[0]));
  const f = extname(p) && existsSync(p) ? p : join(dist, 'index.html');
  r.writeHead(200, { 'content-type': type[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(54341);

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const open = async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR', timezoneId: 'America/New_York' });
  const p = await c.newPage();
  p.setDefaultTimeout(10_000);
  p.on('pageerror', (e) => { console.error('SAYFA HATASI', e.message); process.exitCode = 1; });
  await p.goto('http://127.0.0.1:54341/');
  const b = (name, exact = true) => p.getByRole('button', { name, exact }).filter({ visible: true }).last();
  return { p, b, shot: (n) => p.waitForTimeout(350).then(() => p.screenshot({ path: `${shots}/${n}.png` })) };
};
const step = (s) => console.log('✓', s);
const pushes = async (title) => { // gelene kadar en çok 5 saniye bekler
  for (let i = 0; i < 25; i++) {
    const hit = (await (await fetch('http://127.0.0.1:54331/bildirimler')).json()).filter((m) => m.title === title);
    if (hit.length) return hit;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`bildirim gelmedi: ${title}`);
};
const tap = (p, action, data) => p.evaluate((detail) => window.dispatchEvent(new CustomEvent('pomadio-push', { detail })), { action, data });

const db = new pg.Client(process.env.DEVDB ?? 'postgres://postgres@127.0.0.1:54329/pomadio_dev');
await db.connect();
const ok = async (q) => { const { data, error } = await q; assert.equal(error, null, error?.message); return data; };
const stamp = Date.now(), name = `Işık Berber ${stamp % 1000}`;
// Dükkan hazırlığı: ekranları e2e/kuafor.mjs deniyor
const o = createClient('http://127.0.0.1:54331', 'yerel', { auth: { persistSession: false } });
await ok(o.auth.signUp({ email: `isik${stamp}@ornek.test`, password: 'deneme-sifre-1', options: { data: { full_name: 'Işık Usta' } } }));
const shop = await ok(o.rpc('create_shop', { p_name: name, p_kind: 'men', p_country: 'TR', p_region: 'Antalya', p_district: 'Kumluca', p_timezone: 'Europe/Istanbul', p_staff_name: 'Mehmet' }));
await ok(o.from('staff').insert({ shop_id: shop.id, name: 'Kemal' }).select('id'));
await ok(o.from('shops').update({ address: 'Merkez Mah. 12', phone: '0500 000 00 00' }).eq('id', shop.id).select('id'));
for (const n of [1, 2, 3, 4, 5]) await ok(o.rpc('complete_setup_step', { p_shop: shop.id, p_step: n }));
await ok(o.from('services').update({ price: 350 }).eq('shop_id', shop.id).eq('code', 'm_cut').select('id'));
const sunday = new Date(Date.now() + 86400e3).toLocaleDateString('en', { timeZone: 'Europe/Istanbul', weekday: 'short' }) === 'Sun';
const day = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', weekday: 'long' }).format(new Date(Date.now() + 86400e3 * (sunday ? 2 : 1)));
try {
  const { p, b, shot } = await open();
  await b('Müşteriyim').click();
  await b('Erkek').click();
  await p.getByRole('button', { name: /^Şehir ve ilçe/ }).click();
  await p.getByLabel('Şehir ya da ilçe yaz').fill('kuml');
  await b('Kumluca').click();
  await p.getByLabel('Kuaförünün adı').fill('ışık');
  await b(name).waitFor();
  await shot('m1-ilk');
  await b(name).click();
  await p.getByText('Senin kuaförün').waitFor();
  step('kuaförünü adıyla buldu');

  await p.getByText('Merkez Mah. 12').waitFor();
  await p.getByRole('button', { name: /^Hizmet: Saç, 40 dk$/ }).waitFor();
  await b('Kemal').click();
  await b(day).click();
  await b('16:40').click();
  await shot('m2-saat');
  await b('Randevu iste').click();
  await p.getByLabel('Adın soyadın').fill('Deniz Yılmaz');
  await p.getByLabel('Telefonu, istersen boş bırak').fill('0555 111 22 33');
  await p.getByLabel('E-posta').fill(`deniz${stamp}@ornek.test`);
  await p.getByLabel('Şifre').fill('deneme-sifre-2');
  await b('Hesap aç').click();
  await p.getByText('Senin kuaförün').waitFor();
  assert.equal(await b('16:40').getAttribute('aria-selected'), 'true', 'giriş yapınca seçim kayboldu');
  await b('Randevu iste').click();
  await p.getByText('Onay bekleniyor').filter({ visible: true }).waitFor();
  await p.getByText(/En geç .* saatinde yanıt gelir/).waitFor();
  await p.getByText('Yanıt gelince haber verelim mi?').waitFor();
  await shot('m3-bekliyor');
  await b('Haber ver').click();
  await p.getByText('Yanıt gelince haber verelim mi?').waitFor({ state: 'detached' });
  step('saat seçti, hesap açınca seçimi korundu, istek gitti');

  const [wait] = await ok(o.rpc('agenda', { p_shop: shop.id, p_day: null }));
  assert.deepEqual([wait.customer_name, wait.customer_phone, wait.staff_name, wait.starts], ['Deniz Yılmaz', '0555 111 22 33', 'Kemal', '16:40']);
  await ok(o.rpc('decide_appointment', { p_id: wait.id, p_approve: true }));
  await p.getByText(`${name} onayladı`).waitFor({ timeout: 15_000 });
  assert.equal(await p.getByText('350 TL').count(), 0, 'fiyat görünüyor');
  // Yol tarifi telefonun haritasına gider
  await p.evaluate(() => { window.__url = null; window.open = (u) => { window.__url = String(u); return null; }; });
  await b('Yol tarifi').click();
  const url = await p.evaluate(() => window.__url);
  assert.match(decodeURIComponent(url ?? ''), /maps\/dir\/.*destination=Merkez Mah\. 12, Kumluca, Antalya/);
  await shot('m4-onaylandi');
  step('onay kendiliğinden göründü, yol tarifi doğru adrese gidiyor');

  await b('Geri').click();
  await p.getByText('Randevun', { exact: true }).filter({ visible: true }).waitFor();
  await shot('m5-ana');
  await b(day).click();
  await b('Kemal').click();
  await b('16:00').waitFor();
  assert.equal(await p.getByRole('button', { name: '16:40', exact: true }).filter({ visible: true }).count(), 0, 'dolu saat hâlâ açık');
  step('dolan saat kapandı');

  await b('Başka kuaför').click();
  await b('Yarın').click();
  await p.getByText(name).filter({ visible: true }).last().waitFor();
  await shot('m6-liste');
  await b('Kadın').click();
  await p.getByText('Burada bu hizmeti veren kuaför henüz yok.', { exact: false }).or(p.getByText('Kesim')).first().waitFor();
  await b('Erkek').click();
  await b('Geri').click();
  await p.getByText('Senin kuaförün').filter({ visible: true }).waitFor();
  step('başka kuaför listesi');

  // Takvimden ileri tarih
  const far = new Date(Date.now() + 86400e3 * 40);
  if (far.toLocaleDateString('en', { timeZone: 'Europe/Istanbul', weekday: 'short' }) === 'Sun') far.setTime(+far + 86400e3);
  const farName = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', weekday: 'long' }).format(far);
  await p.getByRole('button', { name: /^Tarih seç/ }).filter({ visible: true }).click();
  await shot('m10-takvim');
  while (!(await b(farName).count())) await b('Sonraki ay').click();
  await b(farName).click();
  await p.getByRole('button', { name: `Tarih seç: ${farName}` }).filter({ visible: true }).waitFor();
  await b('09:00').waitFor();
  await p.getByRole('button', { name: /^Tarih seç/ }).filter({ visible: true }).click();
  await b('Sonraki ay').click();
  const tooFar = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', weekday: 'long' }).format(new Date(Date.now() + 86400e3 * 61));
  while (!(await b(tooFar).count()) && await b('Sonraki ay').count()) { const n = await p.getByText(/20\d\d$/).last().textContent(); await b('Sonraki ay').click(); if (n === await p.getByText(/20\d\d$/).last().textContent()) break; }
  if (await b(tooFar).count()) assert.equal(await b(tooFar).isEnabled(), false, '60 günden ilerisi açık');
  await b('Kapat').click();
  step('takvimden 40 gün sonrası seçildi, 60 günden ilerisi kapalı');

  // Randevu biter, uygulama açılınca puan sorulur
  await db.query(`update appointments set status = 'done', during = tstzrange(now() - interval '2 hour', now() - interval '1 hour') where id = $1`, [wait.id]);
  await p.reload();
  await p.getByText('Nasıl geçti?').waitFor();
  assert.equal(await b('Puanı gönder').isEnabled(), false);
  await b('Kemal: 5').click();
  await b(`${name}: 4`).click();
  await shot('m7-puan');
  await b('Puanı gönder').click();
  await p.getByText('Senin kuaförün').filter({ visible: true }).waitFor();
  const { rows } = await db.query('select shop_stars, staff_stars from ratings where appointment_id = $1', [wait.id]);
  assert.deepEqual(rows, [{ shop_stars: 4, staff_stars: 5 }]);
  await p.reload();
  await p.getByText('Senin kuaförün').filter({ visible: true }).waitFor();
  await p.waitForTimeout(800);
  assert.equal(await p.getByText('Nasıl geçti?').count(), 0, 'puan yeniden soruldu');
  step('yıldız verdi, bir daha sorulmadı');

  // İkinci istek ve geri çekme
  await b(day).click();
  await b('10:20').click();
  await b('Randevu iste').click();
  await b('İsteği geri çek').click();
  await b('Evet, iptal et').click();
  await p.getByText('Randevu iptal edildi').waitFor();
  assert.equal((await ok(o.rpc('agenda', { p_shop: shop.id, p_day: null }))).length, 0);
  step('istek geri çekildi, kuaförden düştü');

  await b('Geri').click();
  await b('Randevularım').click();
  const [note] = await pushes(`${name} onayladı`);
  assert.match(note.body, / 16:40, Kemal ile saç$/);
  await b('Bildirimler').click();
  await b('Randevumu hatırlat: 30 dk önce').click();
  await p.locator('[aria-label="Randevumu hatırlat: 30 dk önce"][aria-selected="true"]').waitFor();
  await shot('b3-musteri-ayar');
  await tap(p, 'default', note.data);
  await p.getByText('Randevun tamamlandı').filter({ visible: true }).waitFor();
  await b('Geri').click(); await b('Geri').click();
  assert.equal((await db.query(`select remind_minutes from push_devices d join profiles f on f.id = d.user_id where full_name = 'Deniz Yılmaz'`)).rows[0].remind_minutes, 30);
  step('bildirim geldi, dokununca randevu açıldı, hatırlatma ayarı kaydedildi');
  await p.getByText('tamamlandı', { exact: false }).waitFor();
  await shot('m8-randevularim');
  await b('Çıkış yap').click();
  await p.getByText('Senin kuaförün').filter({ visible: true }).waitFor();
  assert.equal(await b('Randevularım').count(), 0);
  assert.equal((await db.query(`select 1 from push_devices d join profiles f on f.id = d.user_id where full_name = 'Deniz Yılmaz'`)).rowCount, 0, 'çıkınca telefon kaydı silinmedi');
  step('randevularım ve çıkış; kuaför seçimi telefonda kaldı');

  // Dükkan yayından kalkarsa
  await ok(o.from('shops').update({ published: false }).eq('id', shop.id).select('id'));
  await p.reload();
  await p.getByText('Bu kuaför şu an randevu almıyor').waitFor();
  await b('Kuaför ara').click();
  await p.getByText('Kuaförünü bul, bir daha arama').waitFor();
  step('kapanan dükkan anlaşılır söyleniyor');

  await p.setViewportSize({ width: 1180, height: 820 });
  await shot('m9-tablet');
} catch (e) {
  for (const [i, c] of browser.contexts().entries()) await c.pages()[0]?.screenshot({ path: `${shots}/hata-m${i}.png` });
  throw e;
} finally {
  await browser.close();
  web.close();
  await db.end();
}
