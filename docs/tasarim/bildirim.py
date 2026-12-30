"""Bildirim örnek ekranları. Parçalar kurulum.py'den gelir. Çıktı: /tmp/f2/b-erkek.html ve b-kadin.html"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from kurulum import E, K, PIN, TAMAM, TEL, dugme, ek, ff, hap, ic, tin, yuv, GERI

def telefon(t, saat, gun, kartlar):
    """Telefonun kilit ekranı"""
    return ek(t, f'<div style="position:absolute;inset:0;background:{t["soft"]}"></div><div style="position:relative;padding:92px 14px 0;text-align:center"><div style="font-size:18px;font-weight:600">{gun}</div><div style="font-size:92px;font-weight:600;letter-spacing:-4px;line-height:1.05">{saat}</div><div style="margin-top:64px;text-align:left">{kartlar}</div></div>')
def kart(t, ne_zaman, baslik, metin, dugmeler=()):
    d = ''.join(f'<span style="flex:1;height:50px;border-radius:25px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:600;background:{t["act"] if a else t["soft"]};color:{t["actk"] if a else t["ink"]}">{x}</span>' for x, a in dugmeler)
    return f'<div style="background:{t["bg"]};border-radius:28px;padding:16px 18px 18px;margin-bottom:10px"><div style="display:flex;align-items:center;gap:8px;font-size:15px;color:{t["mut"]}"><span style="width:24px;height:24px;border-radius:7px;background:#A83E66;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:14px">P</span>Pomadio<span style="margin-left:auto">{ne_zaman}</span></div><b style="display:block;font-size:19px;margin-top:9px;letter-spacing:-.2px">{baslik}</b><div style="font-size:17px;line-height:1.4;margin-top:2px">{metin}</div>' + (f'<div style="display:flex;gap:8px;margin-top:14px">{d}</div>' if d else '') + '</div>'
def anahtar(t, a, b, acik=1):
    k = f'<span style="width:54px;height:32px;border-radius:16px;background:{t["act"] if acik else t["off"]};padding:4px;box-sizing:border-box;display:flex;justify-content:{"flex-end" if acik else "flex-start"};flex:none"><span style="width:24px;height:24px;border-radius:50%;background:{t["actk"] if acik else t["bg"]}"></span></span>'
    return f'<div style="display:flex;align-items:center;gap:14px;padding:15px 0;border-bottom:1.5px solid {t["line"]}"><div style="flex:1"><b style="font-size:18px">{a}</b><div style="font-size:16px;color:{t["mut"]}">{b}</div></div>{k}</div>'
def ust(t, x, y=''): return f'{yuv(t, GERI)}<div style="font-size:32px;font-weight:600;letter-spacing:-1px;line-height:1.15;margin-top:18px">{x}</div>' + (f'<div style="font-size:17px;color:{t["mut"]};margin-top:6px">{y}</div>' if y else '')
def sayfa(t, b, alt=''): return ek(t, f'<div style="padding:44px 20px 0">{b}</div>{alt}')
def bekleme(t, dukkan, kisi, is_):
    return sayfa(t, f"""{yuv(t, GERI)}<div style="font-size:18px;font-weight:600;color:{t['star']};margin-top:22px">Onay bekleniyor</div><div style="font-size:22px;font-weight:600;margin-top:12px">31 Aralık Perşembe</div>
<div style="font-size:88px;font-weight:600;letter-spacing:-5px;line-height:1.05;margin-left:-4px;opacity:.55">16:40</div><div style="font-size:18px;font-weight:600;margin-top:6px">{dukkan}, {kisi} ile {is_}</div><div style="font-size:17px;color:{t['mut']};margin-top:6px">En geç 14:57'de yanıt gelir.</div>
<div style="margin-top:28px;background:{t['soft']};border-radius:30px;padding:22px"><b style="font-size:21px;letter-spacing:-.3px">Yanıt gelince haber verelim mi?</b><div style="font-size:17px;line-height:1.45;color:{t['mut']};margin-top:6px">Onayı ve randevundan önceki hatırlatmayı bildirimle göndeririz. Reklam göndermeyiz.</div></div>""",
    '<div style="position:absolute;left:0;right:0;bottom:102px;text-align:center;font-size:17px;font-weight:600">Şimdi değil</div>' + dugme(t, 'Haber ver'))
def musteri_ayar(t):
    sec = ''.join(hap(t, x, x == '1 saat önce', 'flex:1;justify-content:center;padding:0;height:50px;border-radius:25px') for x in ('30 dk önce', '1 saat önce', 'Kapalı'))
    return sayfa(t, ust(t, 'Bildirimler') + f'<div style="margin-top:12px">{anahtar(t, "Kuaförün yanıtı", "Onaylayınca ya da saat uymayınca")}{anahtar(t, "Randevu değişikliği", "Kuaför randevunu iptal ederse")}</div><b style="display:block;font-size:18px;margin-top:26px">Randevumu hatırlat</b><div style="display:flex;gap:8px;margin-top:12px">{sec}</div>')
def kuafor_ayar(t):
    return sayfa(t, ust(t, 'Bildirimler', 'Bu telefon için geçerlidir.') + f'<div style="margin-top:12px">{anahtar(t, "Yeni randevu isteği", "Sesli gelir, bildirimden onaylanır")}{anahtar(t, "Yanıt süresi bitiyor", "İsteğin düşmesine 5 dakika kala")}{anahtar(t, "Müşteri iptal etti", "Boşalan saati hemen görürsün")}</div><div style="margin-top:24px;background:{t["soft"]};border-radius:28px;padding:20px;font-size:17px;line-height:1.45">Çalışanın kendi hesabı bağlıysa yalnız kendi randevularının bildirimini alır.</div>')

for t, kisi, is_, mus in ((E, 'Mehmet', 'saç', 'Deniz Yılmaz'), (K, 'Elif', 'kesim', 'Zeynep Kaya')):
    D = 'Örnek Kuaför'; G = '30 Aralık Çarşamba'
    l = [('Kuaför: yeni istek geldi', telefon(t, '14:42', G, kart(t, 'şimdi', 'Yeni randevu isteği', f'{mus}, {is_}<br>Yarın 16:40, {kisi}<br>14:57 olmadan yanıtla', (('Olmaz', 0), ('Onayla', 1))))),
         ('Kuaför: süre bitiyor ve iptal', telefon(t, '14:52', G, kart(t, 'şimdi', 'Yanıt için 5 dakikan kaldı', f'{mus}, yarın 16:40', (('Olmaz', 0), ('Onayla', 1))) + kart(t, '14:20', 'Randevu iptal edildi', f'Can Demir, bugün 18:00, {kisi}. Bu saat yeniden açıldı.'))),
         ('Kuaför: bildirim ayarı', kuafor_ayar(t)),
         ('Müşteri: istek gönderince', bekleme(t, D, kisi, is_)),
         ('Müşteri: onay ve hatırlatma', telefon(t, '15:40', '31 Aralık Perşembe', kart(t, 'şimdi', '1 saat sonra randevun var', f'{D}, 16:40, {kisi}<br>Merkez Mah. 12', (('Yol tarifi', 0),)) + kart(t, 'dün', f'{D} onayladı', f'31 Aralık Perşembe 16:40, {kisi} ile {is_}'))),
         ('Müşteri: bildirim ayarı', musteri_ayar(t))]
    h = ''.join(f'<div><div style="height:44px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:600;font-size:18px">{a}</div>{b}</div>' for a, b in l)
    pathlib.Path(f'/tmp/f2/b-{t["n"]}.html').write_text(f'<meta charset=utf-8><style>{ff}b{{font-weight:600}}body{{margin:0;background:#6f6865;display:grid;grid-template-columns:390px 390px 390px;gap:0 20px;font-family:R;font-size:16px;line-height:1.35}}section{{position:relative;width:390px;height:844px;overflow:hidden}}.hap{{flex:none;height:44px;border-radius:22px;padding:0 16px;display:inline-flex;align-items:center;font-weight:600;font-size:16px}}</style>' + h)
