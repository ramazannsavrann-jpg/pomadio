import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLoad } from '../lib/data';
import { addDays, dayLabel, quarterHours, todayIn } from '../lib/day';
import { useSession, useShop } from '../lib/session';
import { useSetup } from '../lib/setup';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { Btn, ErrorBox, Loading, Row, Screen, Select, Sheet, Toggle, Txt, useAction } from '../lib/ui';

type Day = { on: boolean; opens: string; closes: string };
type Form = { days: Day[]; lunch: Day };
const hm = (x: string) => x.slice(0, 5);
const limits = [0, 30, 60, 120, 180, 360, 720, 1440];

export default function Hours() {
  const shop = useShop();
  const { reload: reloadShop } = useSession();
  const { step, next } = useSetup(2);
  const { staff, name } = useLocalSearchParams<{ staff?: string; name?: string }>();
  const [edit, setEdit] = useState<number | null>(null); // 7: öğle arası
  const [wrong, setWrong] = useState(false);
  const { busy, error, act } = useAction();
  const { data: form, setData, error: loadError, reload } = useLoad<Form>(async () => {
    const [hours, breaks] = await Promise.all([
      run(supabase.from('work_hours').select('staff_id, weekday, opens, closes').eq('shop_id', shop.id).order('opens')),
      run(supabase.from('breaks').select('staff_id, starts, ends').eq('shop_id', shop.id).order('starts')),
    ]);
    // çalışanın kendi saati yoksa dükkanınki başlangıç olur
    const pick = <T extends { staff_id: string | null }>(rows: T[]) => rows.filter((r) => r.staff_id === (staff && hours.some((h) => h.staff_id === staff) ? staff : null));
    const h = pick(hours), b = pick(breaks)[0];
    return {
      days: t.days.map((_, i) => {
        const d = h.find((x) => x.weekday === i + 1);
        return { on: !!d, opens: hm(d?.opens ?? '09:00'), closes: hm(d?.closes ?? '20:00') };
      }),
      lunch: { on: !!b, opens: hm(b?.starts ?? '13:00'), closes: hm(b?.ends ?? '14:00') },
    };
  }, [shop.id, staff]);
  const today = todayIn(shop.timezone);
  const { data: off, reload: reloadOff } = useLoad(async () => {
    const q = supabase.from('time_off').select('id, during').eq('shop_id', shop.id);
    const rows = await run(staff ? q.eq('staff_id', staff) : q.is('staff_id', null)) as { id: string; during: string }[];
    return rows.map((r) => ({ id: r.id, day: new Intl.DateTimeFormat('en-CA', { timeZone: shop.timezone }).format(new Date(r.during.split('"')[1].replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'))) }))
      .filter((r) => r.day >= today).sort((a, b) => a.day.localeCompare(b.day));
  }, [shop.id, staff]);

  const title = step ? t.setupHours : name ? t.hoursOf(name) : t.hours;
  if (!form) return loadError ? <Screen back title={title}><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;
  const row = edit === null ? null : edit === 7 ? form.lunch : form.days[edit];
  const set = (p: Partial<Day>) => setData(edit === 7 ? { ...form, lunch: { ...form.lunch, ...p } }
    : { ...form, days: form.days.map((d, j) => (edit === j ? { ...d, ...p } : d)) });
  const text = (d: Day) => d.on ? t.until(d.opens, d.closes) : t.closed;

  const save = () => {
    const bad = form.days.some((d) => d.on && d.opens === d.closes) || (form.lunch.on && form.lunch.closes <= form.lunch.opens);
    setWrong(bad);
    if (bad) return;
    act(async () => {
      await run(supabase.rpc('set_hours', {
        p_shop: shop.id, p_staff: staff ?? null,
        p_hours: form.days.flatMap((d, i) => (d.on ? [{ weekday: i + 1, opens: d.opens, closes: d.closes }] : [])),
        p_breaks: form.lunch.on ? [{ starts: form.lunch.opens, ends: form.lunch.closes }] : [],
      }));
      if (step) await next(); else router.back();
    });
  };
  const nextDays = Array.from({ length: 90 }, (_, i) => addDays(today, i)).filter((d) => !off?.some((o) => o.day === d));
  const closeDay = (label: string) => act(async () => {
    const day = nextDays.find((d) => dayLabel(d) === label)!;
    const at = (d: string) => `"${d} 00:00 ${shop.timezone}"`;
    await run(supabase.from('time_off').insert({ shop_id: shop.id, staff_id: staff ?? null, during: `[${at(day)},${at(addDays(day, 1))})` }).select('id'));
    await reloadOff();
  });

  return (
    <Screen back step={step} title={title} sub={step ? t.setupHoursSub : t.hoursSub}
      footer={<><ErrorBox text={wrong ? t.hoursWrong : error} /><Btn title={step ? t.next : t.save} busy={busy} disabled={!!step && !form.days.some((d) => d.on)} onPress={save} /></>}>
      <View>
        {[...form.days, form.lunch].map((d, i) => {
          const label = i === 7 ? t.lunch : t.days[i];
          return (
            <Row key={i} label={`${label}: ${text(d)}`} onPress={() => setEdit(i)}>
              <Txt kind="strong" style={{ flex: 1, fontSize: 18 }}>{label}</Txt>
              <Txt kind={d.on ? undefined : 'soft'} style={{ fontSize: 18 }}>{text(d)}</Txt>
            </Row>);
        })}
      </View>
      {!staff && !step && <Select label={t.cancelLimit} value={t.before(shop.cancel_minutes)} options={limits.map(t.before)}
        onChange={(v) => act(async () => {
          await run(supabase.from('shops').update({ cancel_minutes: limits.find((m) => t.before(m) === v) }).eq('id', shop.id).select('id'));
          await reloadShop();
        })} />}
      {!staff && !step && <Select label={t.aheadLimit} value={t.aheadDays(shop.max_days_ahead)} options={[7, 14, 30, 60, 90, 180].map(t.aheadDays)}
        onChange={(v) => act(async () => {
          await run(supabase.from('shops').update({ max_days_ahead: parseInt(v, 10) }).eq('id', shop.id).select('id'));
          await reloadShop();
        })} />}
      {!step && <Select label={t.dayOff} value={null} placeholder={t.pickDay} options={nextDays.map(dayLabel)} onChange={closeDay} />}
      {!step && off?.map((o) => (
        <Row key={o.id} last>
          <Txt style={{ flex: 1 }}>{dayLabel(o.day)}, {t.closed.toLocaleLowerCase(t.locale)}</Txt>
          <Btn small tone="plain" title={t.openAgain} onPress={() => act(async () => { await run(supabase.from('time_off').delete().eq('id', o.id).select('id')); await reloadOff(); })} />
        </Row>))}
      <Sheet open={!!row} onClose={() => setEdit(null)} title={edit === 7 ? t.lunch : t.days[edit ?? 0]}>
        {row && <>
          <Toggle title={edit === 7 ? t.lunch : t.open} on={row.on} onChange={(on) => set({ on })} />
          {row.on && <>
            <Select label={edit === 7 ? t.starts : t.opens} value={row.opens} options={quarterHours} onChange={(opens) => set({ opens })} />
            <Select label={edit === 7 ? t.ends : t.closes} value={row.closes} options={quarterHours} onChange={(closes) => set({ closes })} />
          </>}
        </>}
      </Sheet>
    </Screen>
  );
}
