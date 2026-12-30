import { useState } from 'react';
import { FlatList, Linking, Platform, Pressable, View } from 'react-native';
import iller from '../data/tr-iller.json';
import { t } from './texts';
import { useC } from './theme';
import { Btn, Field, Icon, Sheet, Txt } from './ui';

const regions = iller as Record<string, string[]>;
type Place = { region: string; district: string | null };
const all: Place[] = Object.entries(regions).flatMap(([region, ds]) => [{ region, district: null }, ...ds.map((district) => ({ region, district }))]);
const low = (x: string) => x.toLocaleLowerCase(t.locale);
export const placeName = (p: { region: string | null; district: string | null }) =>
  !p.region ? null : p.district ? `${p.district}, ${p.region}` : t.wholeOf(p.region);

/** Tek kutuda şehir ve ilçe: şehir seçince ilçeleri açılır, ilçe adı yazınca doğrudan bulunur. */
export function PlacePick({ region, district, onChange }: { region: string | null; district: string | null; onChange: (p: Place) => void }) {
  const C = useC();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [city, setCity] = useState<string | null>(null);
  const list = q ? all.filter((p) => low(p.district ?? p.region).startsWith(low(q))).slice(0, 60)
    : city ? all.filter((p) => p.region === city) : all.filter((p) => !p.district);
  const choose = (p: Place) => {
    if (!p.district && !(city === p.region)) { setCity(p.region); setQ(''); return; }
    onChange(p); setOpen(false);
  };
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.place}: ${placeName({ region, district }) ?? ''}`}
        onPress={() => { setQ(''); setCity(null); setOpen(true); }}
        style={{ minHeight: 70, borderRadius: 28, paddingHorizontal: 20, backgroundColor: C.soft, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Icon name="pin" color={C.star} />
        <View style={{ flex: 1 }}>
          <Txt kind="soft" style={{ fontSize: 15, lineHeight: 20 }}>{t.place}</Txt>
          <Txt kind={region ? 'strong' : 'soft'} style={{ fontSize: 18 }}>{placeName({ region, district }) ?? t.choose}</Txt>
        </View>
        <Icon name="down" color={C.mut} size={20} />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={city ?? t.whichCity} tall>
        <Field label={t.placeSearch} value={q} onChangeText={setQ} />
        <FlatList data={list} keyExtractor={(p) => `${p.region}/${p.district}`} keyboardShouldPersistTaps="handled" style={{ flex: 1 }}
          ListEmptyComponent={<Txt kind="soft">{t.none}</Txt>}
          renderItem={({ item: p }) => {
            const title = p.district ?? (city === p.region ? t.wholeOf(p.region) : p.region);
            return (
              <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={() => choose(p)}
                style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1.5, borderBottomColor: C.line }}>
                <Txt kind="strong" style={{ flex: 1, fontSize: 18 }}>{title}</Txt>
                {p.district && !city && <Txt kind="soft">{p.region}</Txt>}
                {!p.district && !city && <Icon name="next" size={18} color={C.mut} />}
              </Pressable>);
          }} />
      </Sheet>
    </>
  );
}

type Spot = { shop_name: string; address: string | null; district: string; region: string; lat?: number | null; lng?: number | null };
/** Telefonun harita uygulamasını yol tarifiyle açar; dükkan konumunu kaydettiyse tam kapıya */
export function directionsUrl(s: Spot) {
  const to = s.lat != null && s.lng != null ? `${s.lat},${s.lng}` : encodeURIComponent([s.address, s.district, s.region].filter(Boolean).join(', '));
  return Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${to}` : `https://www.google.com/maps/dir/?api=1&destination=${to}`;
}
export function Address(s: Spot) {
  const C = useC();
  if (!s.address) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.soft, borderRadius: 32, paddingLeft: 18, paddingRight: 9, paddingVertical: 9 }}>
      <Icon name="pin" color={C.star} />
      <View style={{ flex: 1 }}>
        <Txt kind="strong" numberOfLines={2}>{s.address}</Txt>
        <Txt kind="soft" style={{ fontSize: 15, lineHeight: 20 }}>{s.district}, {s.region}</Txt>
      </View>
      <Btn small title={t.directions} onPress={() => Linking.openURL(directionsUrl(s))} />
    </View>
  );
}
