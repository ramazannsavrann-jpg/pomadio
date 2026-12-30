import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLoad } from '../lib/data';
import { addDays, dayLabel, quarterHours, todayIn } from '../lib/day';
import { useSession, useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { serviceName, t } from '../lib/texts';
import type { Service, Staff } from '../lib/types';
import { Btn, Chip, ErrorBox, Field, Loading, Screen, Select, Txt, useAction } from '../lib/ui';

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

export default function Manual() {
  const shop = useShop();
  const { isOwner, session } = useSession();
  const today = todayIn(shop.timezone);
  const [day, setDay] = useState(useLocalSearchParams<{ day?: string }>().day ?? today);
  const [staff, setStaff] = useState<string | null>(null);
  const [service, setService] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const { busy, error, act } = useAction();

  const { data, error: loadError, reload } = useLoad(async () => {
    const [people, services, links] = await Promise.all([
      run(supabase.from('staff').select('*').eq('shop_id', shop.id).eq('active', true).order('sort').order('created_at')) as Promise<Staff[]>,
      run(supabase.from('services').select('*').eq('shop_id', shop.id).eq('active', true).order('audience').order('sort')) as Promise<Service[]>,
      run(supabase.from('staff_services').select('staff_id, service_id').eq('shop_id', shop.id)),
    ]);
    return { people: isOwner ? people : people.filter((p) => p.user_id === session?.user.id), services, links };
  }, [shop.id]);

  const who = data?.people.find((p) => p.id === staff) ?? data?.people[0];
  const offered = data && who ? data.services.filter((s) => who.all_services || data.links.some((l) => l.staff_id === who.id && l.service_id === s.id)) : [];
  const what = offered.find((s) => s.id === service) ?? offered[0];

  const { data: slots } = useLoad(async () => (who && what
    ? (await run(supabase.rpc('free_slots', { p_shop: shop.id, p_service: what.id, p_day: day, p_staff: who.id })) as { local_time: string }[]).map((x) => x.local_time)
    : []), [who?.id, what?.id, day]);

  if (!data) return loadError ? <Screen back title={t.manualTitle}><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;
  const save = () => act(async () => {
    await run(supabase.rpc('add_manual_appointment', {
      p_staff: who!.id, p_service: what!.id, p_local: `${day} ${time}`, p_name: name, p_phone: phone || null,
    }));
    router.back();
  });

  return (
    <Screen back title={t.manualTitle}
      footer={<><ErrorBox text={error} /><Btn title={t.saveAppointment} busy={busy} disabled={!who || !what || !time || !name.trim()} onPress={save} /></>}>
      {data.people.length > 1 && <>
        <Txt kind="strong">{t.who}</Txt>
        <View style={wrap}>{data.people.map((p) => <Chip key={p.id} title={p.name} on={p.id === who?.id} onPress={() => { setStaff(p.id); setTime(null); }} />)}</View>
      </>}
      <Txt kind="strong">{t.what}</Txt>
      <View style={wrap}>{offered.map((s) => <Chip key={s.id} title={`${serviceName(s)}, ${s.minutes} ${t.min}`} on={s.id === what?.id} onPress={() => { setService(s.id); setTime(null); }} />)}</View>
      {offered.length === 0 && <Txt kind="soft">{t.noServices}</Txt>}
      <Txt kind="strong">{t.day}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Chip title="‹" on={false} style={{ width: 50 }} onPress={() => { if (day > today) { setDay(addDays(day, -1)); setTime(null); } }} />
        <Txt kind="h2" style={{ flex: 1, textAlign: 'center' }}>{day === today ? t.today : dayLabel(day)}</Txt>
        <Chip title="›" on={false} style={{ width: 50 }} onPress={() => { setDay(addDays(day, 1)); setTime(null); }} />
      </View>
      <Txt kind="strong">{t.time}</Txt>
      {slots?.length === 0 && <Txt kind="soft">{t.noSlot}</Txt>}
      <View style={wrap}>{slots?.map((x) => <Chip key={x} title={x} on={x === time} onPress={() => setTime(x)} style={{ minWidth: 74 }} />)}</View>
      <Select label={t.otherTime} value={time && !slots?.includes(time) ? time : null} options={quarterHours} onChange={setTime} />
      <Field label={t.customerName} value={name} onChangeText={setName} maxLength={80} />
      <Field label={t.phoneOptional} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={24} />
    </Screen>
  );
}
