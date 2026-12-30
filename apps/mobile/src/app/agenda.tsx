import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Bar } from '../lib/bar';
import { useLoad } from '../lib/data';
import { addDays, dayLabel, timeIn, todayIn } from '../lib/day';
import { useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { serviceName, t } from '../lib/texts';
import type { AgendaItem } from '../lib/types';
import { Btn, C, Card, Chip, ErrorBox, Screen, Sheet, Txt, useAction } from '../lib/ui';

const what = (a: AgendaItem) => serviceName({ code: a.service_code, custom_name: a.service_name });

export default function Agenda() {
  const shop = useShop();
  const today = todayIn(shop.timezone);
  const [day, setDay] = useState(today);
  const [only, setOnly] = useState<string | null>(null);
  const [open, setOpen] = useState<AgendaItem | null>(null);
  const [sure, setSure] = useState(false);
  const { busy, error, act } = useAction();
  const { data, error: loadError, reload } = useLoad(async () => {
    const get = (p_day: string | null) => run(supabase.rpc('agenda', { p_shop: shop.id, p_day })) as Promise<AgendaItem[]>;
    const [waiting, items] = await Promise.all([get(null), get(day)]);
    return { day, waiting, items };
  }, [shop.id, day], 20_000);

  const waiting = data?.waiting ?? [];
  const items = data?.day === day ? data.items : [];
  const people = [...new Map(items.map((i) => [i.staff_id, i.staff_name]))];
  const shown = only && people.some(([id]) => id === only) ? items.filter((i) => i.staff_id === only) : items;

  const decide = (id: string, ok: boolean) => act(async () => {
    try { await run(supabase.rpc('decide_appointment', { p_id: id, p_approve: ok })); } finally { await reload(); }
  });
  const change = async (fn: string, args: object) => {
    if (await act(async () => { await run(supabase.rpc(fn, args)); await reload(); })) { setOpen(null); setSure(false); }
  };

  return (
    <Screen title={shop.name} bar={<Bar at="agenda" />}
      footer={<Btn title={t.addAppointment} onPress={() => router.push(`/manual?day=${day}`)} />}>
      <ErrorBox text={error ?? loadError} onRetry={loadError ? reload : undefined} />

      {waiting.length > 0 && <Txt kind="h2">{t.requests(waiting.length)}</Txt>}
      {waiting.map((a) => (
        <View key={a.id} style={s.request}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Txt kind="h2">{a.customer_name}</Txt>
              <Txt>{what(a)}, {a.minutes} {t.min}</Txt>
              <Txt>{a.staff_name}</Txt>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt style={s.big}>{a.starts}</Txt>
              <Txt>{a.local_day === today ? t.today : dayLabel(a.local_day)}</Txt>
            </View>
          </View>
          <Txt style={{ color: C.waitInk, fontSize: 15 }}>{t.respondBy(timeIn(a.respond_by!, shop.timezone))}</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn tone="plain" title={t.reject} disabled={busy} onPress={() => decide(a.id, false)} style={{ flex: 1 }} />
            <Btn tone="dark" title={t.approve} disabled={busy} onPress={() => decide(a.id, true)} style={{ flex: 2 }} />
          </View>
        </View>))}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Chip title="‹" on={false} onPress={() => setDay(addDays(day, -1))} style={{ width: 50 }} />
        <Pressable accessibilityRole="button" onPress={() => setDay(today)} style={{ flex: 1, minHeight: 46, justifyContent: 'center' }}>
          <Txt kind="h2" style={{ textAlign: 'center' }}>{day === today ? t.today : dayLabel(day)}</Txt>
        </Pressable>
        <Chip title="›" on={false} onPress={() => setDay(addDays(day, 1))} style={{ width: 50 }} />
      </View>

      {people.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip title={t.everyone} on={!only} onPress={() => setOnly(null)} />
          {people.map(([id, name]) => <Chip key={id} title={name} on={only === id} onPress={() => setOnly(id)} />)}
        </View>)}

      {data?.day === day && shown.length === 0 && <Card><Txt kind="soft">{t.emptyDay}</Txt></Card>}
      {shown.length > 0 && (
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          {shown.map((a, i) => (
            <Pressable key={a.id} accessibilityRole="button" onPress={() => { setSure(false); setOpen(a); }}
              style={[s.item, i === shown.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={{ width: 54 }}>
                <Txt kind="strong">{a.starts}</Txt>
                <Txt kind="soft">{a.ends}</Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt kind="strong">{a.customer_name}</Txt>
                <Txt kind="soft">{what(a)}{people.length > 1 ? `, ${a.staff_name}` : ''}</Txt>
              </View>
              {a.status !== 'approved' && (
                <Txt style={{ fontSize: 14, fontWeight: '700', maxWidth: 90, textAlign: 'right', color: a.status === 'done' ? C.green : a.status === 'no_show' ? C.red : C.waitInk }}>{t[a.status]}</Txt>)}
            </Pressable>))}
        </Card>)}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.customer_name ?? ''}>
        {open && <>
          <Txt>{open.starts} - {open.ends}, {what(open)}, {open.staff_name}</Txt>
          {open.source === 'manual' && <Txt kind="soft">{t.byPhone}</Txt>}
          <ErrorBox text={error} />
          {open.customer_phone && <Btn title={`${t.call}: ${open.customer_phone}`} onPress={() => Linking.openURL(`tel:${open.customer_phone}`)} />}
          {open.status === 'pending' && <Btn tone="dark" title={t.approve} busy={busy} onPress={() => change('decide_appointment', { p_id: open.id, p_approve: true })} />}
          {open.started && open.status !== 'pending' && (
            <Btn tone="plain" busy={busy} title={open.status === 'no_show' ? t.markCame : t.markNoShow}
              onPress={() => change('mark_no_show', { p_id: open.id, p_no_show: open.status !== 'no_show' })} />)}
          {!open.started && (sure
            ? <><Txt kind="strong">{t.cancelSure}</Txt><Btn tone="danger" busy={busy} title={t.yesCancel} onPress={() => change('cancel_appointment', { p_id: open.id })} /></>
            : <Btn tone="danger" title={t.cancelAppointment} onPress={() => setSure(true)} />)}
        </>}
      </Sheet>
    </Screen>
  );
}
const s = StyleSheet.create({
  request: { backgroundColor: C.wait, borderRadius: 18, padding: 16, gap: 12 },
  big: { fontSize: 32, lineHeight: 38, fontWeight: '800' },
  item: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 8 },
});
