# Çalışma kuralları

- Ramazan'a Türkçe yaz, kısa ve sade. İşi kendin yap, ona yalnız onay kalsın.
- Yeni ekranın önce örneğini göster, onaydan sonra kodla. Onaylı ekranlar: docs/ekranlar.
- Küçük istekleri biriktir, APK'yı tek pakette çıkar.
- Boş saat hesabı yalnız veritabanındadır (`private.slots`). İstemcide ikinci bir hesap yazma.
- Randevu durumu yalnız fonksiyonlarla değişir. Tabloya istemciden yazma izni verme.
- Yeni tablo: RLS aç, `private.is_member` / `is_owner` kullan, "başka dükkan göremez" testine ekle.
- Yeni fonksiyon: PUBLIC, anon ve authenticated yetkisini geri al, sonra yalnız gerekene ver.
- Hata kodları (`slot_taken` gibi) istemcide 7 dile çevrilir, veritabanına cümle yazma.
- Ücretli hizmet açmadan ve yayından önce Ramazan'a sor.
- Test geçmeden birleştirme. Test: `npm test`.
