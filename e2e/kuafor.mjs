// Kuaför tarafını baştan sona tarayıcıda dener. Önce: dev/sunucu.mjs açık ve apps/mobile/dist hazır olmalı.
import { createServer } from 'node:http';
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';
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
}).listen(54340);

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const open = async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR', timezoneId: 'America/New_York' });
  const p = await c.newPage();
  p.setDefaultTimeout(10_000);
  p.on('pageerror', (e) => { console.error('SAYFA HATASI', e.message); process.exitCode = 1; });
  await p.goto('http://127.0.0.1:54340/');
  const b = (name, exact = true) => p.getByRole('button', { name, exact }).last();
  return { p, b, shot: (n) => p.waitForTimeout(350).then(() => p.screenshot({ path: `${shots}/${n}.png` })) };
};
const step = (s) => console.log('✓', s);
const pick = async (p, label, value) => {
  await p.getByRole('button', { name: `${label}:` }).last().click();
  await p.getByPlaceholder('Ara').last().fill(value);
  await p.getByRole('button', { name: value, exact: true }).last().click();
};
const stamp = Date.now();
try {
  const { p, b, shot } = await open();
  await shot('01-giris');
  await b('Kuaförüm').click();
  await p.getByLabel('Adın soyadın').fill('Elif Sahip');
  await p.getByLabel('E-posta').fill(`elif${stamp}@ornek.test`);
  await p.getByLabel('Şifre').fill('deneme-sifre-1');
  await shot('02-hesap');
  await b('Hesap aç').click();
  await b('Dükkanını kaydet').click();
  await p.getByLabel('Dükkan adı').fill('Örnek Kuaför');
  await p.getByLabel('Adın soyadın').last().fill('Elif');
  await b('İkisi').click();
  await pick(p, 'İl', 'Antalya');
  await pick(p, 'İlçe', 'Kumluca');
  await shot('03-dukkan');
  await b('Dükkanımı aç').click();
  await p.getByText('Hangi işleri yapıyorsun?').waitFor();
  step('hesap ve dükkan açıldı');

  await b('Kadın hizmetleri').click();
  await p.getByRole('checkbox', { name: 'Pedikür' }).click();
  await b('Erkek hizmetleri').click();
  await p.getByRole('button', { name: 'Saç: 40 dk' }).click();
  await p.getByRole('button', { name: '30 dk', exact: true }).last().click();
  await b('Listede olmayanı kendin yaz').click();
  await p.getByLabel('Hizmet adı').fill('Bıyık düzeltme');
  await b('Ekle').click();
  await shot('04-hizmetler');
  await b('Kaydet (17 hizmet seçili)').click();
  await p.getByText('Bu gün için randevu yok.').waitFor();
  step('hizmetler seçildi, süre değişti, kendi hizmeti eklendi');

  await p.getByRole('tab', { name: 'Çalışanlar' }).click();
  for (const name of ['Ayşe', 'Mehmet']) {
    await b('Çalışan ekle').click();
    await p.getByLabel('Adı', { exact: true }).last().fill(name);
    await b('Ekle').click();
    await p.getByText('Verdiği hizmetler').waitFor();
    if (name === 'Ayşe') {
      await b('Hepsini kaldır').click();
      for (const s of ['Dip boya', 'Röfle', 'Pedikür']) await p.getByRole('checkbox', { name: s }).click();
      await shot('05-calisan-hizmet');
    }
    await b('Kaydet').click();
    await p.getByText('Çalışanlarım').waitFor();
  }
  await p.getByText('17 hizmetten 3 tanesi').waitFor();
  await p.getByText('Bütün hizmetler').nth(1).waitFor();
  await shot('06-calisanlar');
  step('sahip çalışanın hizmetlerini tek tek seçti');

  await p.getByRole('button', { name: /Mehmet/ }).last().click();
  await p.getByRole('switch', { name: 'Kendi çalışma saati olsun' }).click();
  await p.getByText('Mehmet saatleri').waitFor();
  await p.getByRole('switch', { name: 'Cumartesi' }).click();
  await shot('07-saatler');
  await b('Kaydet').click();
  await p.getByRole('switch', { name: 'Kendi çalışma saati olsun', checked: true }).waitFor();
  await b('Kaydet').click();
  step('çalışana özel saat');

  await p.getByRole('button', { name: /Ayşe/ }).last().click();
  await b('Davet kodu oluştur').click();
  const code = await p.getByText(/^[0-9A-F]{10}$/).textContent();
  await b('‹ Geri').click();

  // Yarın veya Pazar'sa Pazartesi: elle randevu
  await p.getByRole('tab', { name: 'Randevular' }).click();
  await b('›').click();
  const label = async () => p.getByRole('button', { name: /gün|(\d+ \S+ \S+)/ }).allTextContents();
  if ((await label()).some((x) => x.includes('Pazar') && !x.includes('Pazartesi'))) await b('›').click();
  await b('Randevu ekle').click();
  await b('Mehmet').click();
  await b('Saç, 30 dk').click();
  await b('09:30').click();
  await p.getByLabel('Müşteri adı').fill('Hasan Bey');
  await p.getByLabel('Telefon (isteğe bağlı)').fill('0532 000 00 00');
  await shot('08-randevu-ekle');
  await b('Randevuyu kaydet').click();
  await p.getByText('Hasan Bey').waitFor();
  step('telefonla gelen randevu eklendi');

  // Müşteri isteği (müşteri ekranları 4. aşamada, şimdilik aynı sunucudan istenir)
  const m = createClient('http://127.0.0.1:54331', 'yerel', { auth: { persistSession: false } });
  await m.auth.signUp({ email: `deniz${stamp}@ornek.test`, password: 'deneme-sifre-2', options: { data: { full_name: 'Deniz Müşteri' } } });
  const ok = async (q) => { const { data, error } = await q; assert.equal(error, null); return data; };
  const found = await ok(m.rpc('search_shops', { p_audience: 'women', p_country: 'TR', p_district: 'Kumluca' }));
  const page = await ok(m.rpc('shop_page', { p_slug: found.at(-1).slug }));
  const ayse = page.staff.find((s) => s.name === 'Ayşe');
  assert.deepEqual(page.services.filter((s) => s.staff.includes(ayse.id)).map((s) => s.code).sort(), ['w_highlights', 'w_pedicure', 'w_root_color']);
  const root = page.services.find((s) => s.code === 'w_root_color');
  const next = new Date(Date.now() + 86400e3 * 1);
  if (new Intl.DateTimeFormat('en', { timeZone: page.timezone, weekday: 'short' }).format(next) === 'Sun') next.setTime(+next + 86400e3);
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: page.timezone }).format(next);
  const slots = await ok(m.rpc('free_slots', { p_shop: page.id, p_service: root.id, p_day: iso, p_staff: ayse.id }));
  await ok(m.rpc('request_appointment', { p_shop: page.id, p_service: root.id, p_starts: slots[0].starts_at, p_staff: ayse.id }));
  await p.getByRole('tab', { name: 'Ayarlar' }).click();
  await shot('09-ayarlar');
  await p.getByRole('tab', { name: 'Randevular' }).click();
  await p.getByText('1 yeni istek').waitFor();
  await b('›').click();
  await p.getByText('Hasan Bey').waitFor();
  await shot('10-istek');
  await b('Onayla').click();
  await p.getByText('1 yeni istek').waitFor({ state: 'detached' });
  await p.getByText('Deniz Müşteri').waitFor();
  await shot('11-gun');
  step('müşteri isteği geldi ve onaylandı');

  // Çalışan kendi telefonundan
  const w = await open();
  await w.b('Kuaförüm').click();
  await w.p.getByLabel('Adın soyadın').fill('Ayşe Çalışan');
  await w.p.getByLabel('E-posta').fill(`ayse${stamp}@ornek.test`);
  await w.p.getByLabel('Şifre').fill('deneme-sifre-3');
  await w.b('Hesap aç').click();
  await w.b('Davet kodum var').click();
  await w.p.getByLabel('Davet kodu').fill(code);
  await w.b('Dükkana katıl').click();
  await w.p.getByRole('tab', { name: 'Randevular' }).waitFor();
  assert.equal(await w.p.getByRole('tab', { name: 'Çalışanlar' }).count(), 0);
  await w.b('›').click();
  await w.p.getByText('Deniz Müşteri').waitFor();
  assert.equal(await w.p.getByText('Hasan Bey').count(), 0);
  await w.shot('12-calisan-ekrani');
  step('çalışan yalnız kendi randevusunu görüyor');

  // Sahip iptal eder
  await p.getByRole('button', { name: /Hasan Bey/ }).click();
  await p.getByText('Ara: ').waitFor();
  await b('Randevuyu iptal et').click();
  await shot('13-iptal');
  await b('Evet, iptal et').click();
  await p.getByText('Hasan Bey').first().waitFor({ state: 'detached' });
  step('iptal');
  await p.reload();
  await p.getByRole('tab', { name: 'Randevular' }).waitFor();
  step('sayfa yenilenince oturum açık kaldı');
  await p.getByRole('tab', { name: 'Ayarlar' }).click();
  await b('Çıkış yap').click();
  await b('Kuaförüm').click();
  await b('Hesabım var').click();
  await p.getByLabel('E-posta').fill(`elif${stamp}@ornek.test`);
  await p.getByLabel('Şifre').fill('yanlis-sifre');
  await b('Giriş yap').click();
  await p.getByText('E-posta veya şifre yanlış.').waitFor();
  await p.getByLabel('Şifre').fill('deneme-sifre-1');
  await b('Giriş yap').click();
  await p.getByRole('tab', { name: 'Çalışanlar' }).waitFor();
  step('çıkış, yanlış şifre ve yeniden giriş');
} catch (e) {
  for (const [i, c] of browser.contexts().entries()) await c.pages()[0]?.screenshot({ path: `${shots}/hata-${i}.png` });
  throw e;
} finally {
  await browser.close();
  web.close();
}
