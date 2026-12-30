import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLoad } from '../lib/data';
import { useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { serviceName, t } from '../lib/texts';
import type { Audience, CatalogItem, Service } from '../lib/types';
import { Btn, Card, Check, Chip, ErrorBox, Field, Loading, Screen, Select, Sheet, useAction } from '../lib/ui';

type Row = { key: string; id?: string; code: string | null; custom_name: string | null; audience: Audience; minutes: number; on: boolean; sort: number; changed?: boolean };
const lengths = Array.from({ length: 48 }, (_, i) => `${(i + 1) * 5} ${t.min}`);

export default function Services() {
  const shop = useShop();
  const first = useLocalSearchParams<{ first?: string }>().first === '1';
  const [tab, setTab] = useState<Audience>(shop.kind === 'women' ? 'women' : 'men');
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');
  const { busy, error, act } = useAction();

  const { data: rows, setData, error: loadError, reload } = useLoad<Row[]>(async () => {
    const [catalog, mine] = await Promise.all([
      run(supabase.from('service_catalog').select('*').order('sort')) as Promise<CatalogItem[]>,
      run(supabase.from('services').select('*').eq('shop_id', shop.id).order('sort')) as Promise<Service[]>,
    ]);
    const has = new Map(mine.filter((m) => m.code).map((m) => [m.code, m]));
    return [
      ...catalog.filter((c) => shop.kind === 'both' || c.audience === shop.kind || has.get(c.code)?.active).map((c) => {
        const m = has.get(c.code);
        return { key: c.code, id: m?.id, code: c.code, custom_name: null, audience: c.audience, sort: c.sort, minutes: m?.minutes ?? c.minutes, on: m?.active ?? false };
      }),
      ...mine.filter((m) => !m.code).map((m) => ({ key: m.id, id: m.id, code: null, custom_name: m.custom_name, audience: m.audience, sort: m.sort, minutes: m.minutes, on: m.active })),
    ];
  }, [shop.id]);

  if (!rows) return loadError ? <Screen back title={t.servicesTitle}><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;
  const set = (key: string, p: Partial<Row>) => setData(rows.map((r) => (r.key === key ? { ...r, ...p, changed: true } : r)));
  const count = rows.filter((r) => r.on).length;

  const save = () => act(async () => {
    const changed = rows.filter((r) => r.changed);
    await Promise.all(changed.filter((r) => r.id).map((r) =>
      run(supabase.from('services').update({ minutes: r.minutes, active: r.on }).eq('id', r.id!).select('id'))));
    const fresh = changed.filter((r) => !r.id && r.on);
    if (fresh.length) {
      await run(supabase.from('services').insert(fresh.map((r) => ({
        shop_id: shop.id, code: r.code, custom_name: r.custom_name, audience: r.audience, minutes: r.minutes, sort: r.sort,
      }))).select('id'));
    }
    if (first) router.replace('/agenda'); else router.back();
  });
  const addOwn = () => {
    setData([...rows, { key: `yeni-${rows.length}`, code: null, custom_name: custom.trim(), audience: tab, minutes: 30, on: true, sort: 1000 + rows.length, changed: true }]);
    setCustom(''); setAdding(false);
  };
  const list = rows.filter((r) => r.audience === tab);

  return (
    <Screen back={!first} title={t.servicesTitle} sub={t.servicesSub}
      footer={<><ErrorBox text={error} /><Btn title={`${t.save} (${t.selected(count)})`} busy={busy} disabled={!count} onPress={save} /></>}>
      {shop.kind === 'both' && (
        <View style={s.tabs}>
          <Chip style={{ flex: 1 }} title={t.womenServices} on={tab === 'women'} onPress={() => setTab('women')} />
          <Chip style={{ flex: 1 }} title={t.menServices} on={tab === 'men'} onPress={() => setTab('men')} />
        </View>)}
      <Card style={{ paddingVertical: 2, gap: 0 }}>
        {list.map((r, i) => (
          <Check key={r.key} title={serviceName(r)} on={r.on} last={i === list.length - 1} onPress={() => set(r.key, { on: !r.on })}
            right={r.on && <Select small label={serviceName(r)} value={`${r.minutes} ${t.min}`} options={lengths}
              onChange={(v) => set(r.key, { minutes: parseInt(v, 10) })} />} />))}
      </Card>
      <Btn tone="plain" title={t.ownService} onPress={() => setAdding(true)} />
      <Sheet open={adding} onClose={() => setAdding(false)} title={t.ownService}>
        <Field label={t.serviceName} value={custom} onChangeText={setCustom} maxLength={60} autoFocus />
        <Btn title={t.add} disabled={!custom.trim()} onPress={addOwn} />
      </Sheet>
    </Screen>
  );
}
const s = StyleSheet.create({ tabs: { flexDirection: 'row', gap: 8 } });
