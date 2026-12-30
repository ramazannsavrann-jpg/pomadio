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
