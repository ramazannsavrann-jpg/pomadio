# Pomadio

Kuaför ve müşteri için randevu uygulaması. Müşteri boş saati görür ve ister, kuaför onaylar.
Kuaför ilk ay ücretsiz, sonra ayda 1000 TL öder. Müşteri ödemez, komisyon yoktur.

- Platform: Android ve iPhone (React Native, Expo), veritabanı Supabase (PostgreSQL)
- Diller: Türkçe, İngilizce, Arapça, Almanca, İspanyolca, Portekizce, Fransızca

| Dosya | İçerik |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Çalışma kuralları, her oturumda ilk okunur |
| [docs/KARARLAR.md](docs/KARARLAR.md) | Kesinleşen kararlar |
| [docs/ILERLEME.md](docs/ILERLEME.md) | Yapılanlar ve sıradaki iş |
| docs/ekranlar | Onaylı 11 örnek ekran |
| supabase/migrations | Veritabanı ve randevu motoru |
| tests | Testler |

## Test

PostgreSQL 16 veya üstü gerekir (btree_gist eklentisiyle).

```
npm ci
TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/postgres npm test
```

Testler `pomadio_test` veritabanını silip yeniden kurar.

## Uygulamayı yerelde denemek

`dev/sunucu.mjs` Supabase yerine geçer (PostgREST programı gerekir):

```
POSTGREST=/yol/postgrest node dev/sunucu.mjs
npm run web
```

Baştan sona deneme: `cd apps/mobile && npx expo export --platform web`, sonra `node e2e/kuafor.mjs`.
