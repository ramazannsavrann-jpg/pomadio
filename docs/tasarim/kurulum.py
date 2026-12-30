import pathlib
ID=pathlib.Path('/tmp/f2/ids.txt').read_text().split()
def u(i,w,h,extra=''): return f'https://images.unsplash.com/photo-{ID[i]}?w={w*2}&h={h*2}&fit=crop&q=80{extra}'
KADIN=dict(n='kadin',bg='#FFFAF9',ink='#3A2230',mut='#6A4B5B',soft='#F8E4E8',act='#A83E66',actk='#FFFFFF',star='#C4567D',line='#EBCFD7',off='#D9B4C0')
ERKEK=dict(n='erkek',bg='#2B211D',ink='#F6ECE3',mut='#DCCDC2',soft='#41332D',act='#EBCBB2',actk='#2B1C15',star='#EBCBB2',line='#5A4840',off='#6E5A50')
STAR='M12 2.800c.5 0 .95.28 1.170.730l2.300 4.700 5.150.760c1.060.150 1.480 1.460.710 2.200l-3.730 3.660.880 5.150c.180 1.050-.920 1.860-1.870 1.360L12 18.930l-4.610 2.430c-.95.5-2.050-.31-1.870-1.360l.880-5.150-3.730-3.660c-.77-.74-.35-2.050.71-2.200l5.150-.76 2.300-4.700c.22-.45.67-.73 1.170-.73z'
def star(c,z=16): return f'<svg width="{z}" height="{z}" viewBox="0 0 24 24" style="flex:none"><path d="{STAR}" fill="{c}"/></svg>'
def ic(d,c,z=22,w=2): return f'<svg width="{z}" height="{z}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="{d}"/></svg>'
ARA='M10.500 17.500a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.800 15.800L21 21';ASA='M6 9l6 6 6-6';GERI='M15 5l-7 7 7 7';KALP='M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z';KAM='M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600z'
def img(i,w,h,css='',pos=''): return f'<img src="{u(i,w,h,pos)}" width="{w}" height="{h}" style="display:block;object-fit:cover;{css}">'
def daire(i,z,css=''): return img(i,z,z,f'border-radius:50%;flex:none;{css}')
def hap(t,x,on=0,css=''): return f'<span class="hap" style="background:{t["act"] if on else t["soft"]};color:{t["actk"] if on else t["ink"]};{css}">{x}</span>'
def yuv(t,d,css='',c=None): return f'<span style="width:46px;height:46px;border-radius:50%;background:{t["soft"]};display:flex;align-items:center;justify-content:center;flex:none;{css}">{ic(d,c or t["ink"])}</span>'
def puan(t,p,s=''): return f'<span style="display:inline-flex;align-items:center;gap:4px;font-weight:600;font-size:16px">{star(t["star"])}{p}{f"<span style=&quot;font-weight:400;color:{t["mut"]}&quot;>{s}</span>".replace("&quot;",chr(34)) if s else ""}</span>'
def dugme(t,a,b=''): return f'<div style="position:absolute;left:20px;right:20px;bottom:22px;height:64px;border-radius:32px;background:{t["act"]};color:{t["actk"]};display:flex;align-items:center;justify-content:{"space-between" if b else "center"};padding:0 28px;font-size:19px;font-weight:600"><span>{a}</span><span style="font-weight:400;font-size:16px">{b}</span></div>'
def ek(t,b): return f'<section style="background:{t["bg"]};color:{t["ink"]}">{b}</section>'

PIN='M12 21c4.500-4.800 7-8.200 7-11.300A7 7 0 0 0 5 9.700C5 12.800 7.500 16.200 12 21zM12 12a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z'
YOL='M20 4L4 11l7 2 2 7z';TEL='M6 3.500h3l1.500 4.500-2 1.500a11 11 0 0 0 6 6l1.500-2 4.500 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4 5.700 2 2 0 0 1 6 3.500z';TAMAM='M5 12.500l4.500 4.500L19 7'
KR=['#F3C2D0','#F7D2BD','#DCCFEF'];ER=['#EBCBB2','#A9C6DA','#DDD2C8']
def tin(t,i,ad,z,sec=False):
    c=(KR if t is K else ER)[i%3]
    return f'<div style="width:{z}px;height:{z}px;border-radius:50%;flex:none;margin:3px auto;background:{c};color:#33211B;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:{round(z*.42)}px;{f"box-shadow:0 0 0 3px {t['bg']},0 0 0 6px {t['act']}" if sec else ""}">{ad[0]}</div>'
def liste(t,sec,hiz,dk):
    seg=''.join(f'<span style="flex:1;height:44px;border-radius:22px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:600;background:{t["act"] if x==sec else "transparent"};color:{t["actk"] if x==sec else t["mut"]}">{x}</span>' for x in('Kadın','Erkek'))
    h=''.join(hap(t,a,k==0) for k,(a,i) in enumerate(hiz))
    d=''.join(f'<div style="padding:14px 0 15px;border-top:{0 if k==0 else 1.5}px solid {t["line"]}"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:20px;letter-spacing:-.3px">{a}</b>{puan(t,*q) if isinstance(q,tuple) else f'<b>{q}</b>'}</div><div style="display:flex;justify-content:space-between;color:{t["mut"]};font-size:16px"><span>{y}</span><span style="color:{t["ink"]};font-weight:600">{f}</span></div><div style="display:flex;gap:8px;margin-top:9px">{"".join(hap(t,x) for x in s)}</div></div>' for k,(a,q,y,f,s) in enumerate(dk))
    return ek(t,f'<div style="padding:42px 20px 0"><div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font-size:30px;font-weight:600;letter-spacing:-.8px;line-height:1.1;display:flex;align-items:center;gap:6px">Kumluca{ic(ASA,t["ink"],24,2.4)}</div><div style="color:{t["mut"]};font-size:16px">Antalya</div></div>{yuv(t,ARA)}</div><div style="display:flex;margin-top:14px;background:{t["soft"]};border-radius:25px;padding:3px">{seg}</div><div style="display:flex;gap:8px;margin:16px -20px 6px 0;overflow:hidden;white-space:nowrap">{h}</div>{d}</div>')
def adres(t): return f'<div style="margin-top:16px;display:flex;align-items:center;gap:12px;background:{t["soft"]};border-radius:28px;padding:9px 9px 9px 18px">{ic(PIN,t["star"],24)}<div style="flex:1;line-height:1.25"><b style="font-size:16px">Merkez Mah. 12</b><div style="font-size:15px;color:{t["mut"]}">Kumluca, Antalya</div></div><span class="hap" style="background:{t["act"]};color:{t["actk"]};gap:8px">{ic(YOL,t["actk"],18,2.2)}Yol tarifi</span></div>'
def saat(t,ad,p,say,hizmet,ekip,grup,sonuc):
    e=''.join(f'<div style="text-align:center;width:82px">{tin(t,k,n,62,k==0)}<div style="font-weight:{600 if k==0 else 400};font-size:16px;margin-top:8px">{n}</div></div>' for k,(n,q) in enumerate(ekip))
    e+=f'<div style="text-align:center;width:82px"><div style="width:62px;height:62px;margin:3px auto;border-radius:50%;box-sizing:border-box;border:2px dashed {t["mut"]}"></div><div style="font-size:16px;margin-top:8px;line-height:1.25">Fark etmez</div></div>'
    g=''.join(f'<div style="flex:1;height:70px;border-radius:24px;background:{t["act"] if k==1 else t["soft"]};color:{t["actk"] if k==1 else t["ink"]};display:flex;flex-direction:column;align-items:center;justify-content:center"><span style="font-size:15px">{a}</span><b style="font-size:22px;line-height:1.15">{b}</b></div>' for k,(a,b) in enumerate([('Bugün','30'),('Per','31'),('Cum','1'),('Cmt','2'),('Pzt','4')]))
    s=f'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px">{"".join(hap(t,x,x=="16:20","height:54px;border-radius:27px;font-size:20px;justify-content:center;padding:0") for x in grup)}</div>'
    return ek(t,f"""<div style="padding:42px 20px 0"><div style="display:flex;align-items:center;justify-content:space-between"><span style="font-size:17px;color:{t['mut']}">Senin kuaförün</span><span class="hap" style="background:{t['soft']};gap:8px">{ic(ARA,t['ink'],18,2.4)}Başka kuaför</span></div>
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px"><div style="font-size:30px;font-weight:600;letter-spacing:-.8px;line-height:1.15">{ad}</div>{puan(t,p,say)}</div>{adres(t)}
<div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;font-size:17px;padding:8px 4px"><b>{hizmet}</b><span style="color:{t['mut']};display:flex;align-items:center;gap:6px;font-size:16px">Değiştir{ic(ASA,t['mut'],18)}</span></div>
<div style="display:flex;justify-content:space-between;margin:8px -6px 0">{e}</div><div style="display:flex;gap:8px;margin-top:16px">{g}</div>{s}</div>
<div style="position:absolute;left:28px;right:28px;bottom:98px;font-size:16px;color:{t['mut']}">Kuaför onaylayınca kesinleşir, sana haber veririz.</div>"""+dugme(t,'Randevu iste',sonuc))
def onay(t,ad,kisi,hizmet,i):
    sat=lambda a,b: f'<div style="display:flex;justify-content:space-between;padding:13px 0;border-bottom:1.5px solid {t["line"]};font-size:17px"><span style="color:{t["mut"]}">{a}</span><b>{b}</b></div>'
    return ek(t,f"""<div style="padding:42px 20px 0"><div style="display:flex;justify-content:space-between">{yuv(t,GERI)}<span class="hap" style="background:{t['soft']};gap:8px">{ic(TEL,t['ink'],18)}Ara</span></div>
<div style="margin-top:26px;display:flex;align-items:center;gap:10px;font-size:18px;font-weight:600;color:{t['star']}">{ic(TAMAM,t['star'],26,3)}{ad} onayladı</div>
<div style="font-size:22px;margin-top:18px;font-weight:600">Yarın, 31 Aralık</div><div style="font-size:104px;font-weight:600;letter-spacing:-5px;line-height:1;margin-left:-5px">16:20</div>
<div style="font-size:17px;color:{t['mut']};margin-top:8px">Bir gün önce ve 1 saat önce hatırlatırız.</div>
<div style="margin-top:20px">{sat('Kiminle',kisi)}{sat('Hizmet',hizmet[0])}{sat('Süre',hizmet[1])}{sat('Dükkanda ödenecek',hizmet[2])}</div>{adres(t)}</div>
<div style="position:absolute;left:0;right:0;bottom:108px;text-align:center;font-size:16px;color:{t['mut']}">Yarın 15:20’ye kadar iptal edebilirsin.</div><div style="position:absolute;left:20px;right:20px;bottom:30px;height:60px;border-radius:30px;background:{t['soft']};display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:600">Randevuyu iptal et</div>""")
def puanla(t,kim,ne,ad,i,s2,s1):
    def blok(yuz,b,a,n): return f'<div style="margin-top:44px"><div style="display:flex;gap:16px;align-items:center">{yuz}<div><b style="font-size:26px;letter-spacing:-.5px">{b}</b><div style="color:{t["mut"]};font-size:16px">{a}</div></div></div><div style="display:flex;justify-content:space-between;margin-top:18px">{"".join(star(t["star"] if k<n else t["off"],62) for k in range(5))}</div></div>'
    dk=f'<div style="width:64px;height:64px;border-radius:22px;background:{t["soft"]};display:flex;align-items:center;justify-content:center;flex:none">{ic(MAKAS,t["star"],30)}</div>'
    kis=tin(t,i,kim,64).replace('margin:3px auto','margin:0')
    return ek(t,f"""<div style="padding:42px 20px 0"><div style="display:flex;justify-content:flex-end"><span style="height:46px;display:flex;align-items:center;font-weight:600;font-size:16px;color:{t['mut']}">Geç</span></div><div style="font-size:38px;font-weight:600;letter-spacing:-1.2px;line-height:1.1;margin-top:8px">Nasıl geçti?</div><div style="color:{t['mut']};font-size:17px;margin-top:6px">{ne}</div>
{blok(kis,kim,'İşinden memnun kaldın mı?',s2)}{blok(dk,ad,'Dükkandan memnun kaldın mı?',s1)}</div>
<div style="position:absolute;left:20px;right:20px;bottom:98px;text-align:center;font-size:16px;color:{t['mut']}">Kimin kaç verdiği hiç görünmez.</div>"""+dugme(t,'Puanı gönder'))
MAKAS='M6.500 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM6.500 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8.700 7.800L20 18M8.700 16.200L20 6'

def bekle(t,ad,kisi,hizmet):
    return ek(t,f"""<div style="padding:42px 20px 0"><div style="display:flex;justify-content:space-between">{yuv(t,GERI)}</div>
<div style="margin-top:26px;font-size:18px;font-weight:600;color:{t['star']}">Onay bekleniyor</div><div style="font-size:22px;margin-top:18px;font-weight:600">Yarın, 31 Aralık</div><div style="font-size:104px;font-weight:600;letter-spacing:-5px;line-height:1;margin-left:-5px;opacity:.55">16:20</div>
<div style="font-size:19px;margin-top:12px;font-weight:600">{ad}, {kisi} ile {hizmet}</div>
<div style="margin-top:30px;background:{t['soft']};border-radius:30px;padding:20px 22px;font-size:17px;line-height:1.45">En geç <b>15:12</b>’de yanıt gelir. Gelmezse istek düşer, sana haber verip başka boş saat öneririz.</div></div>
<div style="position:absolute;left:0;right:0;bottom:102px;text-align:center;font-size:17px;font-weight:600">İsteği geri çek</div>"""+dugme(t,'Kuaförü ara'))
def ilk(t,sec):
    seg=''.join(f'<div style="flex:1;height:104px;border-radius:34px;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:600;letter-spacing:-.6px;background:{t["act"] if x==sec else t["soft"]};color:{t["actk"] if x==sec else t["ink"]}">{x}</div>' for x in('Kadın','Erkek'))
    al=lambda i,x,y: f'<div style="margin-top:12px;height:72px;border-radius:30px;background:{t["soft"]};display:flex;align-items:center;gap:14px;padding:0 20px">{ic(i,t["star"],26)}<div style="flex:1;line-height:1.25"><div style="font-size:15px;color:{t["mut"]}">{y}</div><b style="font-size:18px">{x}</b></div>{ic(ASA,t["mut"],20)}</div>'
    return ek(t,f"""<div style="padding:56px 20px 0"><div style="font-size:20px;font-weight:600">Pomadio</div><div style="font-size:40px;font-weight:600;letter-spacing:-1.3px;line-height:1.1;margin-top:26px">Kuaförünü bul, bir daha arama</div>
<div style="display:flex;gap:12px;margin-top:30px">{seg}</div>{al(PIN,'Kumluca, Antalya','Şehir ve ilçe')}{al(ARA,'Örnek Kuaför','Kuaförünün adı')}
<div style="margin-top:26px;font-size:17px;line-height:1.45;color:{t['mut']}">Kuaförünün verdiği karekodu okutursan doğrudan onun sayfası açılır.</div></div>
<div style="position:absolute;left:0;right:0;bottom:102px;text-align:center;font-size:17px;font-weight:600">Karekod okut</div>"""+dugme(t,'Kuaförümü göster'))
K,E=KADIN,ERKEK
kek=[('Elif','4,9'),('Ayşe','4,7'),('Fatma','4,8')];eek=[('Mehmet','4,9'),('Kemal','4,6'),('Murat','4,8')]

S={}
for n,t,sec,ek3,sv,sure,fy,tm,hz,dk in [('kadin',K,'Kadın',kek,'Kesim','60','450',['15:00','16:20','18:00'],['Kesim','Boya','Fön','Röfle','Maşa'],[('Papatya Güzellik',('4,6','(84)'),'Çarşı Cad., 5 kişi','500 TL',['15:20','15:40','17:40']),('Salon Elif',('4,7','(51)'),'Sahil Yolu, 2 kişi','400 TL',['17:00','18:40','19:00']),('Ayna Kuaför','Yeni','Okul Sok., tek kişi','350 TL',['Yarın 09:00']),('Lale Kuaför',('4,5','(33)'),'Merkez Mah., 3 kişi','420 TL',['18:20'])]),
 ('erkek',E,'Erkek',eek,'Saç','40','350',['15:00','16:20','17:40','19:00','19:20'],['Saç','Sakal','Saç ve sakal','Yıkama','Bakım'],[('Işık Berber',('4,9','(212)'),'Merkez Mah., tek kişi','300 TL',['17:20','19:20']),('Usta Eller',('4,5','(67)'),'Çarşı Cad., 4 kişi','300 TL',['15:20','16:40','17:00']),('Makas Salon','Yeni','Liman Cad., tek kişi','250 TL',['Yarın 09:00']),('Berber Hasan',('4,7','(48)'),'Liman Cad., 2 kişi','250 TL',['18:00','19:20'])])]:
    kisi=ek3[0][0]; A='Örnek Kuaför'
    S[n]=[ilk(t,sec),saat(t,A,'4,8','(126)',f'{sv}, {sure} dk, {fy} TL',ek3,tm,f'{kisi}, 16:20'),bekle(t,A,kisi,sv.lower()),onay(t,A,kisi,(sv,f'{sure} dakika',f'{fy} TL'),0),puanla(t,kisi,f'{sv}, dün 16:20',A,0,5,4),liste(t,sec,[(h,0) for h in hz],dk)]


ARTI='M12 5v14M5 12h14';KILIT='M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z'
def adim(t,k,n=5): return f'<div style="display:flex;gap:6px;margin-top:4px">'+''.join(f'<span style="flex:1;height:8px;border-radius:4px;background:{t["act"] if x<k else t["soft"]}"></span>' for x in range(n))+'</div>'
def bas(t,k,x,y): return f'<div style="display:flex;justify-content:space-between;align-items:center;height:46px">{yuv(t,GERI)}<span style="font-size:16px;color:{t["mut"]}">Adım {k} / 5</span></div><div style="margin-top:12px">{adim(t,k)}</div><div style="font-size:32px;font-weight:600;letter-spacing:-1px;line-height:1.15;margin-top:20px">{x}</div><div style="font-size:17px;color:{t["mut"]};margin-top:6px">{y}</div>'
def alan(t,y,x,sag=''): return f'<div style="margin-top:12px;height:70px;border-radius:28px;background:{t["soft"]};display:flex;align-items:center;padding:0 12px 0 20px"><div style="flex:1;line-height:1.25"><div style="font-size:15px;color:{t["mut"]}">{y}</div><b style="font-size:18px">{x}</b></div>{sag}</div>'
def sayfa(t,b,alt): return ek(t,f'<div style="padding:44px 20px 0">{b}</div>{alt}')
def hosgeldin(t):
    r=''.join(f'<div style="display:flex;align-items:center;gap:16px;height:62px;border-bottom:1.5px solid {t["line"]}"><span style="width:34px;height:34px;border-radius:50%;background:{t["soft"]};display:flex;align-items:center;justify-content:center;font-weight:600">{k}</span><b style="font-size:18px;flex:1">{x}</b></div>' for k,x in enumerate(['Hizmetlerin, süre ve fiyat','Çalışma saatlerin','Çalışanların','Adresin ve telefonun','Müşterini çağır'],1))
    return sayfa(t,f'<div style="font-size:20px;font-weight:600;margin-top:10px">Pomadio</div><div style="font-size:36px;font-weight:600;letter-spacing:-1.2px;line-height:1.12;margin-top:28px">Dükkanın açıldı, birlikte hazırlayalım</div><div style="font-size:17px;color:{t["mut"]};margin:12px 0 18px">Yarıda bırakırsan kaldığın yerden sürer.</div>{r}',dugme(t,'Başla'))
def hizmet(t,ls):
    r=''
    for a,d,f,on in ls:
        m=f'<span style="width:32px;height:32px;border-radius:50%;box-sizing:border-box;flex:none;display:flex;align-items:center;justify-content:center;{f"background:{t['act']}" if on else f"border:2px solid {t['mut']}"}">{ic(TAMAM,t["actk"],20,3) if on else ""}</span>'
        r+=f'<div style="display:flex;align-items:center;gap:10px;height:60px;border-bottom:1.5px solid {t["line"]};font-size:18px;color:{t["ink"] if on else t["mut"]}">{m}<span style="flex:1;font-weight:{600 if on else 400}">{a}</span>'+(hap(t,f'{d} dk',0,'padding:0 13px;font-size:15px')+hap(t,f,0,'padding:0 13px;font-size:15px') if on else '')+'</div>'
    return sayfa(t,bas(t,1,'Hangi işleri yapıyorsun?','Süreye ve fiyata dokunup değiştir.')+f'<div style="margin-top:10px">{r}</div>',dugme(t,'Devam et',f'{sum(x[3] for x in ls)} hizmet'))
def saatler(t):
    r=''.join(f'<div style="display:flex;align-items:center;justify-content:space-between;height:53px;border-bottom:1.5px solid {t["line"]};font-size:18px"><b>{g}</b><span style="color:{t["ink"] if s!="Kapalı" else t["mut"]}">{s}</span></div>' for g,s in[*((x,'09:00 - 20:00') for x in('Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi')),('Pazar','Kapalı'),('Öğle arası','13:00 - 14:00')])
    return sayfa(t,bas(t,2,'Ne zaman açıksın?','Farklı olan güne dokunup değiştir.')+f'<div style="margin-top:10px">{r}</div>',dugme(t,'Devam et'))
def calisan(t,ek3,hz):
    r=''.join(f'<div style="display:flex;gap:14px;align-items:center;padding:14px 0;border-bottom:1.5px solid {t["line"]}">{tin(t,k,n,56).replace("margin:3px auto","margin:0")}<div style="flex:1"><b style="font-size:20px">{n}</b><div style="color:{t["mut"]}">{h}</div></div>{ic("M9 5l7 7-7 7",t["mut"],20)}</div>' for k,((n,_),h) in enumerate(zip(ek3,hz)))
    return sayfa(t,bas(t,3,'Yanında kim çalışıyor?','Dokunup hangi işleri yaptığını seç.')+f'<div style="margin-top:8px">{r}</div><div style="margin-top:16px;height:60px;border-radius:30px;border:2px dashed {t["mut"]};display:flex;align-items:center;justify-content:center;gap:8px;font-size:18px;font-weight:600">{ic(ARTI,t["ink"],20,2.4)}Çalışan ekle</div>',f'<div style="position:absolute;left:0;right:0;bottom:100px;text-align:center;font-size:17px;font-weight:600">Tek çalışıyorum</div>'+dugme(t,'Devam et','3 kişi'))
def adresim(t):
    return sayfa(t,bas(t,4,'Müşteri seni nasıl bulsun?','Yol tarifi ve arama düğmesi bununla çalışır.')+'<div style="height:8px"></div>'+alan(t,'Adres','Merkez Mah. 12')+alan(t,'Telefon','0500 000 00 00')+f'<div style="margin-top:22px;background:{t["soft"]};border-radius:30px;padding:20px"><b style="font-size:19px">Dükkanda mısın?</b><div style="font-size:16px;color:{t["mut"]};margin:4px 0 14px;line-height:1.4">Konumunu şimdi kaydet, müşterin tam kapına gelsin.</div><span class="hap" style="background:{t["act"]};color:{t["actk"]};gap:8px;height:50px;border-radius:25px">{ic(PIN,t["actk"],20)}Konumumu kaydet</span></div>',f'<div style="position:absolute;left:0;right:0;bottom:100px;text-align:center;font-size:17px;font-weight:600">Konumu sonra ekle</div>'+dugme(t,'Devam et'))
def cagir(t):
    import random; rn=random.Random(7); N=25; c=''
    def goz(x,y): return any(a<=x<a+7 and b<=y<b+7 for a,b in((0,0),(N-7,0),(0,N-7)))
    for y in range(N):
        for x in range(N):
            if not goz(x,y) and rn.random()<.47: c+=f'<rect x="{x}" y="{y}" width="1.03" height="1.03"/>'
    for a,b in((0,0),(N-7,0),(0,N-7)): c+=f'<path fill-rule="evenodd" d="M{a} {b}h7v7h-7zM{a+1} {b+1}v5h5v-5z"/><rect x="{a+2}" y="{b+2}" width="3" height="3"/>'
    return sayfa(t,bas(t,5,'Dükkanın hazır','Müşterin bunu okutur, doğrudan senin sayfan açılır.')+f'<div style="margin:24px auto 0;width:236px;border-radius:36px;background:#fff;padding:26px;box-sizing:border-box"><svg viewBox="0 0 {N} {N}" width="184" height="184" fill="#2B1C15" style="display:block">{c}</svg></div><div style="text-align:center;font-size:22px;font-weight:600;margin-top:14px">Örnek Kuaför</div><div style="display:flex;gap:10px;margin-top:20px"><span class="hap" style="flex:1;justify-content:center;background:{t["soft"]};height:54px;border-radius:27px;padding:0">WhatsApp’ta paylaş</span></div><div style="display:flex;gap:10px;margin-top:10px"><span class="hap" style="flex:1;justify-content:center;background:{t["soft"]};height:54px;border-radius:27px;padding:0">Yazdırmak için kaydet</span></div>',dugme(t,'Randevulara geç'))
S={'kadin':[hosgeldin(K),hizmet(K,[('Kesim',60,'450 TL',1),('Fön',30,'200 TL',1),('Dip boya',75,'900 TL',1),('Röfle',120,'Fiyat yaz',1),('Maşa',45,'',0),('Topuz',60,'',0),('Pedikür',45,'',0)]),saatler(K),calisan(K,kek,['Bütün hizmetler','4 hizmet veriyor','9 hizmet veriyor']),adresim(K),cagir(K)],
 'erkek':[hosgeldin(E),hizmet(E,[('Saç',40,'350 TL',1),('Sakal',20,'150 TL',1),('Saç ve sakal',60,'450 TL',1),('Cilt bakımı',30,'Fiyat yaz',1),('Çocuk tıraşı',30,'',0),('Ense tıraşı',10,'',0),('Saç boya',60,'',0)]),saatler(E),calisan(E,eek,['Bütün hizmetler','6 hizmet veriyor','4 hizmet veriyor']),adresim(E),cagir(E)]}
F='/tmp/f/node_modules/@fontsource/readex-pro/files/readex-pro'
ff=''.join(f"@font-face{{font-family:R;font-weight:{w};src:url(file://{F}-{s}-{w}-normal.woff2);unicode-range:{r}}}" for w in(400,600) for s,r in[('latin','U+0-FF,U+131,U+152-153,U+2000-206F'),('latin-ext','U+100-130,U+132-151,U+154-24F')])
for n,l in S.items():
    pathlib.Path(f'/tmp/f2/u-{n}.html').write_text(f'<meta charset=utf-8><style>{ff}b{{font-weight:600}}body{{margin:0;background:#8b8583;display:grid;grid-template-columns:390px 390px 390px;gap:20px;font-family:R;font-size:16px;line-height:1.35}}section{{position:relative;width:390px;height:844px;overflow:hidden}}.hap{{flex:none;height:44px;border-radius:22px;padding:0 16px;display:inline-flex;align-items:center;font-weight:600;font-size:16px}}</style>'+''.join(l))
