import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLoad } from '../lib/data';
import { addDays, dayLabel, quarterHours, todayIn } from '../lib/day';
import { useSession, useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { serviceName, t } from '../lib/texts';
import type { Service, Staff } from '../lib/types';
import { Btn, Chip, ErrorBox, Field, Loading, Round, Screen, Select, TinPick, Txt, useAction } from '../lib/ui';

export default function Manual() {
  const shop = useShop();
  const { isOwner, session } = useSession();
  const today = todayIn(shop.timezone);
  const from = useLocalSearchParams<{ day?: string; time?: string; staff?: string }>();
  const [day, setDay] = useState(from.day ?? today);
  const [staff, setStaff] = useState<string | null>(from.staff ?? null);
  const [service, setService] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(from.time ?? null);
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

  const labels = offered.map((x) => `${serviceName(x)}, ${x.minutes} ${t.min}`);
  const move = (n: number) => { const d = addDays(day, n); if (d >= today) { setDay(d); setTime(null); } };

  return (
    <Screen back title={t.manualTitle} sub={t.manualSub}
      footer={<><ErrorBox text={error} /><Btn title={t.saveAppointment} detail={who && time ? `${who.name}, ${time}` : undefined} busy={busy}
        disabled={!who || !what || !time || !name.trim()} onPress={save} /></>}>
      <Field label={t.customerName} value={name} onChangeText={setName} maxLength={80} />
      <Field label={t.phoneOptional} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={24} />
      {data.people.length > 1 && <TinPick people={data.people} value={who?.id} onPick={(id) => { setStaff(id); setTime(null); }} />}
      {offered.length === 0 ? <Txt kind="soft">{t.noServices}</Txt>
        : <Select label={t.what} value={what ? labels[offered.indexOf(what)] : null} options={labels}
          onChange={(v) => { setService(offered[labels.indexOf(v)].id); setTime(null); }} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Round icon="back" label={t.prevDay} onPress={() => move(-1)} />
        <Txt kind="strong" style={{ flex: 1, textAlign: 'center', fontSize: 18 }}>{day === today ? t.today : dayLabel(day)}</Txt>
        <Round icon="next" label={t.nextDay} onPress={() => move(1)} />
      </View>
      {slots?.length === 0 && <Txt kind="soft">{t.noSlot}</Txt>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {slots?.map((x) => <Chip key={x} big title={x} on={x === time} onPress={() => setTime(x)} style={{ flexBasis: '30%', maxWidth: '32%', flexGrow: 1 }} />)}
      </View>
      <Select label={t.otherTime} value={time && !slots?.includes(time) ? time : null} options={quarterHours} onChange={setTime} />
    </Screen>
  );
}
