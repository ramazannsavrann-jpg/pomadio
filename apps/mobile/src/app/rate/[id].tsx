import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLoad } from '../../lib/data';
import { dayLabel } from '../../lib/day';
import { run, supabase } from '../../lib/supabase';
import { serviceName, t } from '../../lib/texts';
import type { Visit } from '../../lib/types';
import { Btn, ErrorBox, Loading, Screen, Star, Tin, Txt, useAction } from '../../lib/ui';

function Stars({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${label}: ${n}`} aria-selected={n === value} onPress={() => onChange(n)} hitSlop={4}>
          <Star size={58} on={n <= value} />
        </Pressable>))}
    </View>
  );
}

export default function Rate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [staff, setStaff] = useState(0);
  const [shop, setShop] = useState(0);
  const { busy, error, act } = useAction();
  const { data: v, error: loadError, reload } = useLoad(async () => (await run(supabase.rpc('my_appointments', { p_id: id })) as Visit[])[0] ?? null, [id]);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!v) return loadError ? <Screen back title={t.howWasIt}><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;
  const part = (name: string, ask: string, i: number, value: number, set: (n: number) => void) => (
    <View style={{ gap: 16, paddingTop: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Tin name={name} i={i} size={62} />
        <View style={{ flex: 1 }}><Txt kind="h1" style={{ fontSize: 25, lineHeight: 32 }}>{name}</Txt><Txt kind="soft">{ask}</Txt></View>
      </View>
      <Stars label={name} value={value} onChange={set} />
    </View>);
  return (
    <Screen title={t.howWasIt} sub={`${serviceName({ code: v.service_code, custom_name: v.service_name })}, ${dayLabel(v.local_day)} ${v.starts}`}
      right={<Btn small tone="plain" title={t.skip} onPress={leave} />}
      footer={<>
        <ErrorBox text={error} />
        <Txt kind="soft" style={{ textAlign: 'center' }}>{t.secretStars}</Txt>
        <Btn title={t.sendStars} busy={busy} disabled={!staff || !shop || !v.can_rate}
          onPress={() => act(async () => { await run(supabase.rpc('rate_appointment', { p_id: v.id, p_shop: shop, p_staff: staff }).then((r) => ({ ...r, data: true }))); leave(); })} />
      </>}>
      {part(v.staff_name, t.rateStaff, 0, staff, setStaff)}
      {part(v.shop_name, t.rateShop, 1, shop, setShop)}
    </Screen>
  );
}
