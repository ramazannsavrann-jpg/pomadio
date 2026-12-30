# İlerleme

## Bitti
- 1. aşama: 11 örnek ekran onaylandı.
- 2. aşama, veritabanı ve randevu motoru: 25 test geçiyor. 50 eş zamanlı istekte aynı saati bir kişi alıyor.

## Sırada (3. aşama, kuaför tarafı)
- Expo uygulaması, giriş (e-posta, Google, Apple), dükkan kaydı, hizmet seçimi, saatler, çalışanlar,
  takvim, gelen istekler, elle randevu.
- Çalışanı davet linkiyle hesaba bağlama.
- Başka saat önerme ve saat değiştirme (motorda henüz yok).

## Henüz yok, sonraki aşamalarda
- Bekleme listesi, bildirimler, linkle girişsiz randevu, kazanç özeti, abonelik.
- `private.sweep()` zamanlayıcıya bağlanacak (5. aşama).
- `create_shop` şimdilik 30 gün verir; 8. aşamada ücretsiz ay mağaza aboneliğinden gelecek.
- Motor düz PostgreSQL 16'da denendi, gerçek Supabase projesinde henüz denenmedi.
