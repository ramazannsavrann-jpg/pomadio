# Kararlar (30 Aralık 2026)

- Ad: Pomadio. WIPO marka aramasında kayıt çıkmadı; TÜRKPATENT ve benzer isim kontrolü yayından önce.
- Tek uygulama: girişte müşteri veya kuaför seçilir. Android ve iPhone.
- Müşteri önce Kadın veya Erkek kuaförü seçer. Dükkan türü: erkek, kadın, ikisi.
- Kuaför hazır listeden verdiği hizmetleri işaretler (kadın 21, erkek 19), kendisi de ekler.
- Müşteri çalışanı seçer ya da "fark etmez" der. Çalışan başta bütün hizmetleri verir; dükkan sahibi her çalışanın verdiği hizmetleri tek tek seçer.
- Çalışma saati, öğle arası ve hizmet süresi kuaföre aittir, boş saatler buna göre çıkar.
- Randevu kuaför onaylayınca kesinleşir. Yeni istekte kuaföre bildirim gider.
- Hatırlatma: 30 dakika veya 1 saat önce.
- Uzun süredir gelmeyenler: gün sayısını kuaför belirler, başlangıç 30.
- WhatsApp: uygulama mesaj atmaz, yalnız "WhatsApp'ta paylaş" ve tek hazır metin.
- Komisyon yok, müşteri ücretsiz. Fiyat şimdilik ne ekranda ne belgede yazılır (`showPrices` kapalı, 30.12.2026).
- Diller: tr, en, ar, de, es, pt, fr.

## Öneri olarak kodlanan başlangıç değerleri

Yanıt süresi 15 dk, en yakın randevu 30 dk, en uzak 30 gün, müşteri iptali 1 saat öncesine kadar,
aynı anda en çok 2 bekleyen istek, Pazartesi-Cumartesi 09:00-20:00, öğle arası 13:00-14:00.

## Güncelleme kuralı

- Küçük düzeltme mağazaya gitmez: expo-updates ile açılışta iner, "Yenile" ile veya sonraki açılışta geçerli olur.
- Bu yolla yalnız hata, metin, çeviri, renk ve yerleşim düzeltmesi gönderilir. Apple yeni özelliği bu yolla istemiyor.
- Yeni özellik, yeni izin, yeni telefon parçası (native paket) veya ödeme değişikliği mağaza sürümüyle çıkar.
- runtimeVersion "fingerprint": telefon parçası değişen güncelleme eski sürüme yanlışlıkla gitmez.
- Expo ücretsiz planı ayda 1.000 güncelleme alan kişiye kadar. Aşılmadan önce Ramazan'a sorulur.

## Ekran kuralları (30.12.2026)

- Dolu renk yalnız seçili olana ve ana düğmeye verilir; yol tarifi gibi yan işler açık tonda kalır.
- Aynı bilgi ekranda iki kez yazılmaz. Her şeyi kutuya koyma, yakınlık ve boşlukla grupla.
- Randevu ekranında boş saatler kaydırmadan görünür. Dokunma alanı en az 48.
- Onaylı örnek: `docs/ekranlar/onayli-randevu-*.png`. Kurallar Impeccable'ın yazılı rehberinden, programı kurulmadı.

## Renk kuralı

- Yeşil ve sarı birlikte kullanılmaz (Türkiye'de siyasi çağrışım). Bu kural bütün ekranlar, simge ve mağaza görselleri için geçerli.
- Kadın müşteri renkli, erkek müşteri koyu tema görür. Düzen aynı, yalnız renkler değişir. Erkek: kahve ve krem (onaylandı, 30.12.2026).
- Tarak biçimli saat göstergesi kullanılmaz: beş incelemenin beşinde de açıklamasız anlaşılmadı. Saatler basılabilir düğme olarak yazılır.

## Müşteri tarafı ve puan (30.12.2026, Ramazan)

- Fotoğraf yok: ne dükkan ne müşteri yükler. Yazılı yorum yok.
- Puan yalnız yıldız, 5 üzerinden; dükkana ve çalışana ayrı. Yalnız biten randevunun müşterisi, randevu başına bir kez.
- Dükkan puanı herkese açık. Çalışan puanını yalnız dükkan sahibi ve o çalışan görür.
- Puan en az 10 değerlendirmeden sonra görünür (onaylandı); öncesinde "Yeni".
- Adres, telefonun kendi harita uygulamasını yol tarifiyle açar.
- Dükkanın kendi müşterisine rakip gösterilmez: açılış kendi kuaförüdür, diğerleri "Başka kuaför" arkasında.
- Kuaför ekranları onaylandı (30.12.2026): `docs/ekranlar/onayli-kuafor-*.png`. Müşteri ekranları: `onayli-musteri-*.png`.
- Tablet: iPad ve Android tablet aynı kuraldan geçer, genişlik 768 ve üstündeyse menü solda, gün çalışan sütunlarıyla görünür. Yatay ve dik çalışır.
- İlk kurulum 5 adım (onaylandı, 30.12.2026): hizmetler ve süreler, saatler, çalışanlar, adres ve telefon, karekod. Yarıda kalırsa kaldığı yerden sürer.
- İlk 4 adım bitmeden dükkan müşteriye görünmez. Bunu veritabanı korur (`shops_ready`, `complete_setup_step`), istemciye bırakılmaz.
- Dükkan konumu isteğe bağlıdır, yalnız düğmeye basınca bir kez alınır; 100 metreden kaba konum kaydedilmez.
- Karekodun adresi `EXPO_PUBLIC_LINK_BASE` ile gelir. Boşsa karekod gösterilmez: yanlış kod dükkanın duvarında kalır.

## Bildirimler (30.12.2026, Ramazan)

- Kuaföre: yeni istek, süre bitmeden 5 dakika önce uyarı, müşteri iptali. Dükkan sahibine ve randevunun çalışanına gider.
- Müşteriye: yanıt, kuaförün iptali, hatırlatma (30 dakika, 1 saat ya da kapalı; başlangıç 1 saat). Reklam bildirimi yok.
- İzin ilk açılışta sorulmaz: müşteriye ilk isteğinde, kuaföre kurulumdan sonra sorulur.
- Ayarlar telefona aittir (`push_devices`). `appointments.reminder_minutes` artık kullanılmaz.
- Bildirimdeki "Onayla" uygulamayı açar ve onayı kendisi verir: uygulama kapalıyken arka planda çalıştırmak iPhone'da olmuyor.
- Gönderim Expo'nun ücretsiz servisiyledir. Metin `supabase/functions/push/messages.ts` içinde, uygulamanın kendi metinlerinden kurulur.

## Sunucu ve site (30.12.2026)

- Tanıtım ve karekod sayfası için Ramazan'ın önerisi: aisaasavran.com/uygulamalar/pomadio. Uygulama alt klasörde açılacağı için derlemede `baseUrl` gerekir.
- Veritabanı kararı uygulama gerçek telefonda denenmeye hazır olunca verilir. Supabase ücretsiz planında yer yok (en çok 2 açık proje). Seçenekler Ramazan'a sorulmadan ücretli hizmet açılmaz.

### Sunucu araştırması (30.12.2026, belgelere dayanır, denenmedi)

- **Neon ücretsiz:** veritabanı uyuyor (PostgreSQL, btree_gist, PostgREST uyumlu Data API). Engeller: giriş sistemi belgelerinde React Native / Expo yok ve HTTP-only çerez kullanıyor; ayda 100 CU-saat var, dakikalık zamanlayıcı veritabanını hep uyanık tutarsa 0,25 x 730 = 182 CU-saat eder ve hizmet ayın ortasında durur.
- **Neon ücretli (Launch):** hep açık en küçük boy yaklaşık 182 x 0,106 = 19 dolar/ay, artı depolama. Giriş sorunu sürer.
- **Supabase, Pomadio için ayrı organizasyon, Pro:** 25 dolar/ay, kod değişmez, günlük yedek var. Mevcut organizasyon yükseltilirse üç proje yaklaşık 45 dolar olur.
- İkinci kişisel hesapla ücretsiz sınır aşılmaz.
- Öneri: sunucu gerektirmeyen işler bitene kadar para harcanmaz, sonra ayrı Supabase organizasyonu. Karar Ramazan'da.

### Karar: Firebase (30.12.2026, Ramazan)

- Pomadio Firebase'de kurulur. AI SaaSavran ve Arazi Takip Supabase'de kalır. Önceki Supabase önerileri geçersizdir.
- Ekranlar ve metinler aynı kalır. Tablolar Firestore belgelerine, veritabanı fonksiyonları Cloud Functions'a taşınır; girişte Firebase Auth kullanılır.
- Değişmeyen kurallar: randevu durumu yalnız sunucudaki fonksiyonla değişir, boş saat hesabı tek yerdedir, hazır olmayan dükkan görünmez, dükkanlar birbirini göremez. Mevcut 39 testin senaryoları yeni tarafta da geçmeden geçiş bitmiş sayılmaz.
- Okuma sayısı ücretsiz sınırdadır (günde 50.000): ekranlar 20 saniyede bir sorgulamaz, değişiklik dinlenir.
- Cloud Functions için kartlı plan (Blaze) gerekir. Harcama sınırı Functions için konur; Firestore'da kesin sınır yoktur, uyarı kurulur. Kart ve proje açma Ramazan'ın onayıyla, en sonda.
- Yerel deneme: Firebase emülatörü (Java 25 ister). 50 eş zamanlı istekte saati bir kişinin alması emülatörde denendi.
