import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useCustomer } from '../../lib/customer';
import { Calendar } from '../../lib/calendar';
import { useLoad } from '../../lib/data';
import { addDays, dayLabel, dayShort, todayIn } from '../../lib/day';
import { directionsUrl } from '../../lib/place';
import { useSession } from '../../lib/session';
import { run, supabase } from '../../lib/supabase';
import { money, serviceName, showPrices, t } from '../../lib/texts';
import { useC } from '../../lib/theme';
import type { ShopPage, Visit } from '../../lib/types';
import { Btn, Chip, ErrorBox, Icon, Loading, Points, Round, Screen, Select, TinPick, Txt, useAction } from '../../lib/ui';

const ANY = 'any';

export default function Book() {
  const C = useC();
  const from = useLocalSearchParams<{ slug: string; code?: string; day?: string; time?: string }>();
  const me = useCustomer();
  const { session } = useSession();
  const mine = me.slug === from.slug;
  const [service, setService] = useState<string | null>(null);
  const [staff, setStaff] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(from.day ?? null);
  const [time, setTime] = useState<string | null>(from.time ?? null);
  const [cal, setCal] = useState(false);
  const { busy, error, act } = useAction();
  const { data, error: loadError, reload } = useLoad(async () => {
    const [shop, visits] = await Promise.all([
      supabase.rpc('shop_page', { p_slug: from.slug }).then(({ data, error }) => { if (error) throw new Error(error.message); return data as ShopPage | null; }),
      session ? run(supabase.rpc('my_appointments')) as Promise<Visit[]> : [],
    ]);
    return { shop, visits };
  }, [from.slug, session?.user.id]);

  // Biten randevu bir kez sorulur, "Geç" denirse tekrar sorulmaz
  const ask = data?.visits.find((v) => v.can_rate && !me.asked.includes(v.id))?.id;
  useEffect(() => {
    if (!ask) return;
    me.set({ asked: [...me.asked.slice(-50), ask] });
    router.push(`/rate/${ask}`);
  }, [ask]);

  const shop = data?.shop;
  const services = shop?.services.filter((s) => shop.kind !== 'both' || s.audience === me.audience) ?? [];
  const what = services.find((s) => s.id === service) ?? services.find((s) => s.code === from.code) ?? services[0];
  const people = shop && what ? shop.staff.filter((p) => what.staff.includes(p.id)) : [];
  const choice = !!shop?.staff_choice && people.length > 1;
  const wanted = staff ?? (mine ? me.staff : null) ?? ANY;
  const who = choice ? people.find((p) => p.id === wanted) : people.length === 1 ? people[0] : undefined;
  const today = shop ? todayIn(shop.timezone) : null;
  const at = day ?? today;
  const { data: slots, reload: reloadSlots } = useLoad(async () => {
    if (!shop || !what || !at) return null;
    const rows = await run(supabase.rpc('free_slots', { p_shop: shop.id, p_service: what.id, p_day: at, p_staff: who?.id ?? null })) as { starts_at: string; local_time: string }[];
    return { key: `${what.id}/${at}/${who?.id}`, rows: [...new Map(rows.map((r) => [r.local_time, r.starts_at]))] };
  }, [shop?.id, what?.id, at, who?.id], 30_000);

  if (!data) return loadError ? <Screen back title=""><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;
  if (!shop || !what) {
    return (
      <Screen back={!mine} title={t.shopAway} sub={t.shopAwaySub}>
        <Btn title={t.otherShops} onPress={() => { if (mine) me.set({ slug: null }); router.replace('/find'); }} />
      </Screen>);
  }
  const fresh = slots?.key === `${what.id}/${at}/${who?.id}`;
  const starts = fresh ? slots.rows.find(([x]) => x === time)?.[1] : undefined;
  const labels = services.map((s) => [serviceName(s), `${s.minutes} ${t.min}`, showPrices && s.price != null && money(s.price)].filter(Boolean).join(', '));
  // Takvimden ileri bir tarih seçilince şerit o günden başlar
  const start = at! > addDays(today!, 13) ? at! : today!;
  const strip = Array.from({ length: 14 }, (_, i) => addDays(start, i)).filter((d) => d <= addDays(today!, shop.max_days_ahead));
  const next = data.visits.find((v) => v.status === 'pending' || v.status === 'approved');

  const send = () => {
    if (!session) return router.push('/login');
    act(async () => {
      if (me.phone) await run(supabase.from('profiles').update({ phone: me.phone }).eq('id', session.user.id).select('id'));
      try {
        const row = await run(supabase.rpc('request_appointment', { p_shop: shop.id, p_service: what.id, p_starts: starts, p_staff: who?.id ?? null })) as { id: string };
        me.set({ slug: me.slug ?? shop.slug, staff: who?.id ?? null });
        setTime(null);
        router.push(`/visit/${row.id}`);
      } catch (e) { reloadSlots(); throw e; }
    });
  };

  return (
    <Screen back={!mine} title={shop.name}
      right={<View style={{ alignItems: 'flex-end' }}>{shop.score ? <Points s={shop} /> : <Txt kind="strong">{t.fresh}</Txt>}</View>}
      top={mine ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt kind="soft" style={{ flex: 1, fontSize: 17 }}>{t.yourShop}</Txt>
          {session && <Round icon="list" label={t.myVisits} onPress={() => router.push('/visits')} />}
          <Chip title={t.otherShop} on={false} onPress={() => router.push('/browse')} />
        </View>) : undefined}
      footer={<>
        <ErrorBox text={error} />
        <Txt kind="soft" style={{ textAlign: 'center' }}>{starts ? t.afterApprove : t.pickTime}</Txt>
        <Btn title={t.request} detail={time ? `${at === today ? t.today : dayShort(at!)} ${time}${who ? `, ${who.name}` : ''}` : undefined} busy={busy} disabled={!starts} onPress={send} />
      </>}>
      {next && (
        <Pressable accessibilityRole="button" onPress={() => router.push(`/visit/${next.id}`)}
          style={{ backgroundColor: C.act, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Txt style={{ color: C.actInk }}>{next.status === 'pending' ? t.waitingApproval : t.yourVisit}</Txt>
            <Txt kind="h2" style={{ color: C.actInk }}>{next.local_day === today ? t.today : dayLabel(next.local_day)}, {next.starts}</Txt>
          </View>
          <Icon name="next" color={C.actInk} />
        </Pressable>)}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {shop.address ? <>
          <Icon name="pin" color={C.star} />
          <View style={{ flex: 1 }}>
            <Txt numberOfLines={1}>{shop.address}</Txt>
            <Txt kind="soft" style={{ fontSize: 15, lineHeight: 20 }}>{shop.district}, {shop.region}</Txt>
          </View>
          <Btn small tone="plain" title={t.directions} style={{ minHeight: 48 }} onPress={() => Linking.openURL(directionsUrl({ shop_name: shop.name, address: shop.address, district: shop.district, region: shop.region, lat: shop.lat, lng: shop.lng }))} />
        </> : <Txt kind="soft" style={{ flex: 1 }}>{shop.district}, {shop.region}</Txt>}
        {shop.phone && <Round icon="phone" size={48} label={t.callShop} onPress={() => Linking.openURL(`tel:${shop.phone}`)} />}
      </View>
      {!mine && <Btn small tone="plain" title={t.makeMine} style={{ alignSelf: 'flex-start' }} onPress={() => { me.set({ slug: shop.slug, staff: null }); router.dismissTo(`/book/${shop.slug}`); }} />}
      <View style={{ marginTop: 12, gap: 14 }}>
        <Select slim label={t.what} value={labels[services.indexOf(what)]} options={labels} onChange={(v) => { setService(services[labels.indexOf(v)].id); setTime(null); }} />
        {choice && <TinPick people={people} any value={who?.id ?? ANY} onPick={(id) => { setStaff(id); setTime(null); }} />}
      </View>
      <View style={{ marginTop: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt kind="h2" style={{ flex: 1 }}>{at === today ? `${t.today}, ` : ''}{dayLabel(at!)}</Txt>
          <Round icon="list" size={48} label={`${t.pickDate}: ${dayLabel(at!)}`} onPress={() => setCal(true)} />
        </View>
        <Calendar open={cal} onClose={() => setCal(false)} value={at!} onChange={(d) => { setDay(d); setTime(null); }} min={today!} max={addDays(today!, shop.max_days_ahead)} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          {strip.map((d) => {
            const on = d === at;
            return (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={dayLabel(d)} aria-selected={on} onPress={() => { setDay(d); setTime(null); }}
                style={{ width: 62, height: 64, borderRadius: 22, backgroundColor: on ? C.act : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Txt style={{ fontSize: 14, lineHeight: 18, color: on ? C.actInk : C.mut }}>{d === today ? t.today : dayShort(d)}</Txt>
                <Txt kind="strong" style={{ fontSize: 21, lineHeight: 27, color: on ? C.actInk : C.ink }}>{Number(d.slice(8))}</Txt>
              </Pressable>);
          })}
        </ScrollView>
        {fresh && slots.rows.length === 0 && <Txt style={{ fontSize: 17 }}>{t.noSlotDay}</Txt>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, rowGap: 8 }}>
          {fresh && slots.rows.map(([x]) => <View key={x} style={{ width: '25%', paddingHorizontal: 4 }}><Chip title={x} on={x === time} onPress={() => setTime(x)} style={{ minHeight: 48, paddingHorizontal: 4 }} /></View>)}
        </View>
      </View>
    </Screen>
  );
}
