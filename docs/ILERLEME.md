# İlerleme

## Bitti
- 1. aşama: 11 örnek ekran onaylandı.
- 2. aşama, veritabanı ve randevu motoru: 28 test geçiyor. 50 eş zamanlı istekte aynı saati bir kişi alıyor.

- 3. aşama, kuaför tarafı (apps/mobile): giriş, dükkan kaydı, hizmetler, saatler, çalışanlar, davet kodu,
  günlük liste, istek onayı, elle randevu, iptal. Tarayıcıda baştan sona deneniyor (e2e/kuafor.mjs).

## Sırada
- Görsel tasarım yenileniyor: Ramazan ilk görünümü beğenmedi (30 Aralık). Yeni örnek onaylanınca src/lib/ui.tsx ve ekranlara işlenecek.
- 4. aşama: müşteri tarafı. Başka saat önerme ve saat değiştirme.
- Google ve Apple ile giriş (sunucu açılınca).

## Henüz yok, sonraki aşamalarda
- Bekleme listesi, bildirimler, linkle girişsiz randevu, kazanç özeti, abonelik.
- `private.sweep()` zamanlayıcıya bağlanacak (5. aşama).
- `create_shop` şimdilik 30 gün verir; 8. aşamada ücretsiz ay mağaza aboneliğinden gelecek.
- Motor düz PostgreSQL 16'da denendi, gerçek Supabase projesinde henüz denenmedi.

## 30.12.2026, yeni görünüm

- Kuaför tarafı onaylı tasarıma çevrildi (kadın ve karma dükkan açık, erkek kuaförü koyu).
- Yeni: müşteri listesi ve gelmeyenler, bir gün kapatma, iptal süresi, boşluğa dokunup randevu yazma, tablet düzeni.
- Veritabanı: yıldız puanı (`ratings`, `rate_appointment`, `scores`), boş aralıklar (`free_ranges`).
- Sırada: ilk kurulum yönlendirmesi (örnek onayından sonra), müşteri tarafı, uygulama simgesi.
- Denenmedi: gerçek telefon, gerçek tablet, gerçek sunucu.

## 30.12.2026, müşteri tarafı

- Kuaför bulma, liste, randevu isteme, onay bekleme, onaylanan randevu, iptal, yıldız verme, Randevularım yazıldı. Tarayıcı denemesi: `node e2e/musteri.mjs`.
- Takvimden tarih seçme (`lib/calendar.tsx`): müşteri 60 gün ileriye, dükkan sahibi 7 ile 180 gün arasında ayarlar.
- Dükkan ayarlarına adres, telefon eklendi.
- 1 Ocak 2027'ye kadar gönderimler `[skip ci]` ile yapılır, testler yerelde çalışır (GitHub dakikası doldu). 1 Ocak'ta bir kez CI çalıştır.
- Eksik: hesap silme (mağaza şartı), 6 dil, abonelik, uygulama simgesi.

## 30.12.2026, akşam

- Randevu alma ekranı sadeleşti: 390x844'te kaydırmadan 12 saat görünüyor (önce 3).
- Fiyatlar bütün ekranlardan kaldırıldı (`lib/texts.ts` içinde `showPrices`).
- Depo herkese açık. Anahtar, şifre ve kişisel bilgi yazma.

## 30.12.2026, ilk kurulum

- 5 adımlı kurulum yazıldı (`app/setup.tsx`, `lib/setup.ts`). Hizmet, saat, çalışan ve adres ekranları hem kurulumda hem ayarlarda aynı dosyadır.
- Karekod, WhatsApp'ta paylaşma ve yazdırma: `app/share.tsx`, ayarlarda "Karekodum".
- Yeni paketler: expo-location, expo-print, qrcode-generator.
- Yerelde karekodlu deneme için derlerken `EXPO_PUBLIC_LINK_BASE=http://127.0.0.1:54340` verilir.
- Denenmedi: gerçek telefonda konum izni ve yazdırma ekranı.
- Karekodun çalışması için site adresi ve sunucu gerekiyor.

## 30.12.2026, bildirimler

- Sıra, zamanlama, gönderici ve ekranlar yazıldı: `20261230210000_bildirim.sql`, `supabase/functions/push`, `lib/push.tsx`, `app/notifications.tsx`.
- `dev/sunucu.mjs` bildirimleri gerçek telefona göndermez, `/bildirimler` adresinde toplar. Tarayıcı denemesi `EXPO_PUBLIC_FAKE_PUSH=1` ile derlenir.
- Sunucu açılınca: işlevi yükle, `PUSH_KEY` ver, `supabase/zamanlayici.sql` çalıştır.
- Gerçek telefonda deneme için: Expo proje kimliği (`extra.eas.projectId`), Android için Firebase anahtarı, iPhone için Apple bildirim anahtarı.
- Denenmedi: gerçek telefona bildirim düşmesi, bildirimdeki düğmeler, `supabase/functions/push/index.ts` ve `zamanlayici.sql`.
