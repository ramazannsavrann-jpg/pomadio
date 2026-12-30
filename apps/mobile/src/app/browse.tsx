import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useCustomer } from '../lib/customer';
import { useLoad } from '../lib/data';
import { DateField } from '../lib/calendar';
import { addDays, todayIn } from '../lib/day';
import { PlacePick } from '../lib/place';
import { run, supabase } from '../lib/supabase';
import { money, showPrices, t } from '../lib/texts';
import type { CatalogItem, Listed } from '../lib/types';
import { Chip, ErrorBox, Field, Loading, Points, Row, Screen, Segment, Txt } from '../lib/ui';

export default function Browse() {
  const { audience, region, district, set } = useCustomer();
  const [q, setQ] = useState(useLocalSearchParams<{ q?: string }>().q ?? '');
  const today = todayIn('Europe/Istanbul');
  const [day, setDay] = useState(today);
  const [code, setCode] = useState<string | null>(null);
  const { data: catalog } = useLoad(async () => await run(supabase.from('service_catalog').select('*').order('sort')) as CatalogItem[], []);
  const services = catalog?.filter((c) => c.audience === audience).sort((a, b) => Number(b.common) - Number(a.common) || a.sort - b.sort) ?? [];
  const picked = services.find((c) => c.code === code)?.code ?? services[0]?.code;
  const { data, error, reload } = useLoad(async () => (!region || !picked ? null :
    await run(supabase.rpc('browse_shops', { p_audience: audience, p_country: 'TR', p_region: region, p_district: district, p_code: picked, p_day: day, p_query: q || null })) as Listed[]
  ), [audience, region, district, picked, day, q]);
  const open = (s: Listed, time?: string) => router.push(`/book/${s.slug}?code=${picked}&day=${day}${time ? `&time=${time}` : ''}`);

  return (
    <Screen back title={t.otherShops}>
      <Segment value={audience} onChange={(a) => { set({ audience: a }); setCode(null); }} options={[['women', t.womenShort], ['men', t.menShort]]} />
      <PlacePick region={region} district={district} onChange={set} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {services.map((c) => <Chip key={c.code} title={t.service[c.code]} on={c.code === picked} onPress={() => setCode(c.code)} />)}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip title={t.today} on={day === today} onPress={() => setDay(today)} style={{ flex: 1 }} />
        <Chip title={t.tomorrow} on={day === addDays(today, 1)} onPress={() => setDay(addDays(today, 1))} style={{ flex: 1 }} />
      </View>
      <DateField value={day} onChange={setDay} min={today} max={addDays(today, 180)} today={today} />
      <Field label={t.shopNameSearch} value={q} onChangeText={setQ} />
      <ErrorBox text={error} onRetry={reload} />
      {!data && !error && region && <Loading />}
      {data?.length === 0 && <Txt style={{ fontSize: 18, lineHeight: 26 }}>{t.noShopHere}</Txt>}
      <View>
        {data?.map((s) => (
          <Row key={s.id}>
            <View style={{ flex: 1, gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Txt kind="h2" accessibilityRole="link" onPress={() => open(s)} style={{ flex: 1 }}>{s.name}</Txt>
                {s.score ? <Points s={s} /> : <Txt kind="strong">{t.fresh}</Txt>}
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Txt kind="soft" style={{ flex: 1 }}>{[district ? s.address : s.district, t.people(s.staff_count)].filter(Boolean).join(', ')}</Txt>
                {showPrices && s.price != null && <Txt kind="strong">{money(s.price)}</Txt>}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {s.times.map((x) => <Chip key={x} title={x} on={false} onPress={() => open(s, x)} />)}
                {!s.times.length && <Chip title={t.lookOther} on={false} onPress={() => open(s)} />}
              </View>
            </View>
          </Row>))}
      </View>
    </Screen>
  );
}
