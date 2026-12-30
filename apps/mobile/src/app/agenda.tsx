import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { Bar } from '../lib/bar';
import { Calendar } from '../lib/calendar';
import { useLoad } from '../lib/data';
import { addDays, dayLabel, timeIn, todayIn } from '../lib/day';
import { AskPush } from '../lib/push';
import { useSession, useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { serviceName, t } from '../lib/texts';
import { useC, useWide } from '../lib/theme';
import type { AgendaItem, FreeRange, Staff } from '../lib/types';
import { Btn, Chip, ErrorBox, Round, Screen, Sheet, Tin, Txt, useAction } from '../lib/ui';

const what = (a: AgendaItem) => serviceName({ code: a.service_code, custom_name: a.service_name });

export default function Agenda() {
  const C = useC();
  const wide = useWide();
  const shop = useShop();
  const { isOwner, session } = useSession();
  const today = todayIn(shop.timezone);
  const from = useLocalSearchParams<{ day?: string; at?: string }>(); // bildirimden gelince randevunun günü açılır
  const [day, setDay] = useState(from.day ?? today);
  useEffect(() => { if (from.day) setDay(from.day); }, [from.day, from.at]);
  const [only, setOnly] = useState<string | null>(null);
  const [open, setOpen] = useState<AgendaItem | null>(null);
  const [picking, setPicking] = useState(false);
  const [sure, setSure] = useState(false);
  const { busy, error, act } = useAction();
  const { data, error: loadError, reload } = useLoad(async () => {
    const get = (p_day: string | null) => run(supabase.rpc('agenda', { p_shop: shop.id, p_day })) as Promise<AgendaItem[]>;
    const [waiting, items, free, staff] = await Promise.all([
      get(null), get(day),
      run(supabase.rpc('free_ranges', { p_shop: shop.id, p_day: day })) as Promise<FreeRange[]>,
      run(supabase.from('staff').select('*').eq('shop_id', shop.id).eq('active', true).order('sort').order('created_at')) as Promise<Staff[]>,
    ]);
    return { day, waiting, items, free, staff: isOwner ? staff : staff.filter((p) => p.user_id === session?.user.id) };
  }, [shop.id, day], 20_000);

  const waiting = data?.waiting ?? [];
  const fresh = data?.day === day;
  const staff = data?.staff ?? [];
  const chosen = staff.find((p) => p.id === only)?.id ?? null;
  const columns = wide && staff.length > 1 && !chosen;

  const decide = (id: string, ok: boolean) => act(async () => {
    try { await run(supabase.rpc('decide_appointment', { p_id: id, p_approve: ok })); } finally { await reload(); }
  });
  const change = async (fn: string, args: object) => {
    if (await act(async () => { await run(supabase.rpc(fn, args)); await reload(); })) { setOpen(null); setSure(false); }
  };

  /** Bir çalışanın ya da (boşsa) bütün dükkanın günü: randevular ve boş aralıklar saat sırasında */
  const list = (who: string | null) => {
    const items = data!.items.filter((i) => !who || i.staff_id === who);
    const rows = [
      ...items.map((a) => ({ key: a.id, at: a.starts, a, f: null })),
      ...data!.free.filter((f) => f.staff_id === who).map((f) => ({ key: `bos-${f.starts}`, at: f.starts, a: null, f })),
    ].sort((x, y) => x.at.localeCompare(y.at));
    if (!rows.length) return <Txt kind="soft">{t.emptyDay}</Txt>;
    return rows.map(({ key, at, a, f }) => (
      <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Txt kind="strong" style={{ width: 52, fontSize: 17 }}>{at}</Txt>
        {a ? (
          <Pressable accessibilityRole="button" onPress={() => { setSure(false); setOpen(a); }}
            style={{ flex: 1, minHeight: 60, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 8, justifyContent: 'center', backgroundColor: C.soft, borderWidth: 2, borderColor: a.status === 'pending' ? C.act : C.soft }}>
            <Txt kind="strong" style={{ fontSize: 17 }}>{a.customer_name}</Txt>
            <Txt kind="soft">{[what(a), who ? '' : a.staff_name, a.status === 'approved' ? '' : t[a.status]].filter(Boolean).join(', ')}</Txt>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={`${at} ${t.free}`}
            onPress={() => router.push(`/manual?day=${day}&time=${f!.starts}${who ? `&staff=${who}` : ''}`)}
            style={{ flex: 1, minHeight: 52, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 6, justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.mut }}>
            <Txt kind="soft">{t.free}</Txt>
            <Txt kind="soft" style={{ fontSize: 14, lineHeight: 18 }}>{t.freeUntil(f!.ends)}</Txt>
          </Pressable>)}
      </View>));
  };

  return (
    <Screen title={day === today ? t.today : dayLabel(day).replace(/ \S+$/, '')} sub={day === today ? dayLabel(day) : dayLabel(day).split(' ').at(-1)}
      max={columns ? 1200 : 640} bar={<Bar at="agenda" />}
      onTitle={() => setPicking(true)}
      right={<View style={{ flexDirection: 'row', gap: 8 }}>
        <Round icon="back" label={t.prevDay} onPress={() => setDay(addDays(day, -1))} />
        <Round icon="next" label={t.nextDay} onPress={() => setDay(addDays(day, 1))} />
        <Round main icon="plus" label={t.addAppointment} onPress={() => router.push(`/manual?day=${day}`)} />
      </View>}>
      <ErrorBox text={error ?? loadError} onRetry={loadError ? reload : undefined} />
      <AskPush title={t.askShop} sub={t.askShopSub} />

      {waiting.length > 1 && <Txt kind="strong">{t.requests(waiting.length)}</Txt>}
      <View style={wide ? { flexDirection: 'row', flexWrap: 'wrap', gap: 14 } : { gap: 12 }}>
        {waiting.map((a) => (
          <View key={a.id} style={[{ backgroundColor: C.act, borderRadius: 32, padding: 20, gap: 14 }, wide && { width: 400 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Txt style={{ color: C.actInk }}>{t.newRequest}, {a.local_day === today ? t.today : dayLabel(a.local_day)}</Txt>
                <Txt kind="h1" style={{ color: C.actInk, fontSize: 27, lineHeight: 34 }}>{a.customer_name}</Txt>
                <Txt style={{ color: C.actInk }}>{what(a)}, {a.staff_name}</Txt>
              </View>
              <Txt kind="h1" style={{ color: C.actInk, fontSize: 44, lineHeight: 54, letterSpacing: -2 }}>{a.starts}</Txt>
            </View>
            <Txt style={{ color: C.actInk }}>{t.respondBy(timeIn(a.respond_by!, shop.timezone))}</Txt>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={t.reject} disabled={busy} onPress={() => decide(a.id, false)}
                style={{ flex: 1, minHeight: 54, borderRadius: 27, borderWidth: 2, borderColor: C.actInk, alignItems: 'center', justifyContent: 'center' }}>
                <Txt kind="strong" style={{ color: C.actInk }}>{t.reject}</Txt>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t.approve} disabled={busy} onPress={() => decide(a.id, true)}
                style={{ flex: 2, minHeight: 54, borderRadius: 27, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Txt kind="strong" style={{ fontSize: 19 }}>{t.approve}</Txt>
              </Pressable>
            </View>
          </View>))}
      </View>

      {staff.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          <Chip title={t.everyone} on={!chosen} onPress={() => setOnly(null)} />
          {staff.map((p) => <Chip key={p.id} title={p.name} on={chosen === p.id} onPress={() => setOnly(p.id)} />)}
        </ScrollView>)}

      {fresh && (columns ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 24, flexGrow: 1 }}>
          {staff.map((p, i) => (
            <View key={p.id} style={{ flex: 1, minWidth: 250, gap: 9 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Tin name={p.name} i={i} size={44} /><Txt kind="h2">{p.name}</Txt></View>
              {list(p.id)}
            </View>))}
        </ScrollView>
      ) : <View style={{ gap: 9 }}>{list(chosen ?? (staff.length === 1 ? staff[0].id : null))}</View>)}

      <Calendar open={picking} onClose={() => setPicking(false)} value={day} onChange={setDay} />
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.customer_name ?? ''}>
        {open && <>
          <Txt>{open.starts} - {open.ends}, {what(open)}, {open.staff_name}</Txt>
          {open.source === 'manual' && <Txt kind="soft">{t.byPhone}</Txt>}
          <ErrorBox text={error} />
          {open.customer_phone && <Btn title={`${t.call}: ${open.customer_phone}`} onPress={() => Linking.openURL(`tel:${open.customer_phone}`)} />}
          {open.status === 'pending' && <Btn title={t.approve} busy={busy} onPress={() => change('decide_appointment', { p_id: open.id, p_approve: true })} />}
          {open.started && open.status !== 'pending' && (
            <Btn tone="line" busy={busy} title={open.status === 'no_show' ? t.markCame : t.markNoShow}
              onPress={() => change('mark_no_show', { p_id: open.id, p_no_show: open.status !== 'no_show' })} />)}
          {!open.started && (sure
            ? <><Txt kind="strong">{t.cancelSure}</Txt><Btn tone="danger" busy={busy} title={t.yesCancel} onPress={() => change('cancel_appointment', { p_id: open.id })} /></>
            : <Btn tone="danger" title={t.cancelAppointment} onPress={() => setSure(true)} />)}
        </>}
      </Sheet>
    </Screen>
  );
}
