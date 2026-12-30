import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useCustomer } from '../lib/customer';
import { useLoad } from '../lib/data';
import { PlacePick } from '../lib/place';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { useC } from '../lib/theme';
import { Btn, Field, Row, Screen, Txt } from '../lib/ui';

export default function Find() {
  const C = useC();
  const { audience, region, district, set } = useCustomer();
  const [name, setName] = useState('');
  const q = name.trim();
  const { data: found } = useLoad(async () => (q.length < 2 ? [] :
    await run(supabase.rpc('search_shops', { p_audience: audience, p_country: 'TR', p_region: region, p_district: district, p_query: q })) as { slug: string; name: string; district: string; region: string }[]
  ), [q, audience, region, district]);

  return (
    <Screen title={t.findTitle} footer={<>
      <Btn title={q ? t.showMine : t.showAll} disabled={!region} onPress={() => router.push(q ? `/browse?q=${encodeURIComponent(q)}` : '/browse')} />
      <Btn tone="plain" title={t.iAmShop} onPress={() => { set({ mode: 'shop' }); router.replace('/'); }} />
    </>}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {(['women', 'men'] as const).map((a) => (
          <Pressable key={a} accessibilityRole="button" accessibilityLabel={a === 'women' ? t.womenShort : t.menShort} aria-selected={a === audience} onPress={() => set({ audience: a })}
            style={{ flex: 1, height: 104, borderRadius: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: a === audience ? C.act : C.soft }}>
            <Txt kind="h1" style={{ fontSize: 28, color: a === audience ? C.actInk : C.ink }}>{a === 'women' ? t.womenShort : t.menShort}</Txt>
          </Pressable>))}
      </View>
      <PlacePick region={region} district={district} onChange={set} />
      <Field label={t.yourShopName} value={name} onChangeText={setName} maxLength={80} />
      <View>
        {found?.slice(0, 5).map((s) => (
          <Row key={s.slug} label={s.name} onPress={() => { set({ slug: s.slug }); router.replace(`/book/${s.slug}`); }}>
            <Txt kind="strong" style={{ flex: 1, fontSize: 18 }}>{s.name}</Txt>
            <Txt kind="soft">{s.district}</Txt>
          </Row>))}
        {q.length > 1 && found?.length === 0 && <Txt kind="soft">{t.noShopFound}</Txt>}
      </View>
    </Screen>
  );
}
