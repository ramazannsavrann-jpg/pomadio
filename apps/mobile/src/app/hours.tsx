import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLoad } from '../lib/data';
import { quarterHours } from '../lib/day';
import { useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { Btn, Card, ErrorBox, Loading, Screen, Select, Toggle, useAction } from '../lib/ui';

type Day = { on: boolean; opens: string; closes: string };
type Form = { days: Day[]; lunch: { on: boolean; starts: string; ends: string } };
const hm = (x: string) => x.slice(0, 5);

export default function Hours() {
  const shop = useShop();
  const { staff, name } = useLocalSearchParams<{ staff?: string; name?: string }>();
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
      lunch: { on: !!b, starts: hm(b?.starts ?? '13:00'), ends: hm(b?.ends ?? '14:00') },
    };
  }, [shop.id, staff]);

  const title = name ? t.hoursOf(name) : t.hours;
  if (!form) return loadError ? <Screen back title={title}><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;
  const setDay = (i: number, p: Partial<Day>) => setData({ ...form, days: form.days.map((d, j) => (i === j ? { ...d, ...p } : d)) });
  const setLunch = (p: Partial<Form['lunch']>) => setData({ ...form, lunch: { ...form.lunch, ...p } });

  const save = () => {
    const bad = form.days.some((d) => d.on && d.opens === d.closes) || (form.lunch.on && form.lunch.ends <= form.lunch.starts);
    setWrong(bad);
    if (bad) return;
    act(async () => {
      await run(supabase.rpc('set_hours', {
        p_shop: shop.id, p_staff: staff ?? null,
        p_hours: form.days.flatMap((d, i) => (d.on ? [{ weekday: i + 1, opens: d.opens, closes: d.closes }] : [])),
        p_breaks: form.lunch.on ? [{ starts: form.lunch.starts, ends: form.lunch.ends }] : [],
      }));
      router.back();
    });
  };

  return (
    <Screen back title={title} sub={t.hoursSub}
      footer={<><ErrorBox text={wrong ? t.hoursWrong : error} /><Btn title={t.save} busy={busy} onPress={save} /></>}>
      {form.days.map((d, i) => (
        <Card key={i} style={s.card}>
          <Toggle title={d.on ? t.days[i] : `${t.days[i]}, ${t.closed}`} on={d.on} onChange={(on) => setDay(i, { on })} />
          {d.on && (
            <View style={s.times}>
              <View style={{ flex: 1 }}><Select small label={t.days[i]} value={d.opens} options={quarterHours} onChange={(opens) => setDay(i, { opens })} /></View>
              <View style={{ flex: 1 }}><Select small label={t.days[i]} value={d.closes} options={quarterHours} onChange={(closes) => setDay(i, { closes })} /></View>
            </View>)}
        </Card>))}
      <Card style={s.card}>
        <Toggle title={t.lunch} on={form.lunch.on} onChange={(on) => setLunch({ on })} />
        {form.lunch.on && (
          <View style={s.times}>
            <View style={{ flex: 1 }}><Select small label={t.lunch} value={form.lunch.starts} options={quarterHours} onChange={(starts) => setLunch({ starts })} /></View>
            <View style={{ flex: 1 }}><Select small label={t.lunch} value={form.lunch.ends} options={quarterHours} onChange={(ends) => setLunch({ ends })} /></View>
          </View>)}
      </Card>
    </Screen>
  );
}
const s = StyleSheet.create({ card: { paddingVertical: 8, gap: 6 }, times: { flexDirection: 'row', gap: 10, paddingBottom: 6 } });
