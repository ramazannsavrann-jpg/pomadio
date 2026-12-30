import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLoad } from '../lib/data';
import { useShop } from '../lib/session';
import { useSetup } from '../lib/setup';
import { run, supabase } from '../lib/supabase';
import { money, serviceName, showPrices, t } from '../lib/texts';
import type { Audience, CatalogItem, Service } from '../lib/types';
import { Btn, Check, Chip, ErrorBox, Field, Loading, Screen, Segment, Select, Sheet, useAction } from '../lib/ui';

type Row = { key: string; id?: string; code: string | null; custom_name: string | null; audience: Audience; minutes: number; price: number | null; on: boolean; sort: number; changed?: boolean };
const lengths = Array.from({ length: 48 }, (_, i) => `${(i + 1) * 5} ${t.min}`);

export default function Services() {
  const shop = useShop();
  const { step, next } = useSetup(1);
  const [tab, setTab] = useState<Audience>(shop.kind === 'women' ? 'women' : 'men');
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');
  const [pricing, setPricing] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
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
        return { key: c.code, id: m?.id, code: c.code, custom_name: null, audience: c.audience, sort: c.sort, minutes: m?.minutes ?? c.minutes, price: m?.price ?? null, on: m?.active ?? false };
      }),
      ...mine.filter((m) => !m.code).map((m) => ({ key: m.id, id: m.id, code: null, custom_name: m.custom_name, audience: m.audience, sort: m.sort, minutes: m.minutes, price: m.price, on: m.active })),
    ];
  }, [shop.id]);

  if (!rows) return loadError ? <Screen back title={t.servicesTitle}><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;
  const set = (key: string, p: Partial<Row>) => setData(rows.map((r) => (r.key === key ? { ...r, ...p, changed: true } : r)));
  const count = rows.filter((r) => r.on).length;

  const save = () => act(async () => {
    const changed = rows.filter((r) => r.changed);
    await Promise.all(changed.filter((r) => r.id).map((r) =>
      run(supabase.from('services').update({ minutes: r.minutes, price: r.price, active: r.on }).eq('id', r.id!).select('id'))));
    const fresh = changed.filter((r) => !r.id && r.on);
    if (fresh.length) {
      await run(supabase.from('services').insert(fresh.map((r) => ({
        shop_id: shop.id, code: r.code, custom_name: r.custom_name, audience: r.audience, minutes: r.minutes, price: r.price, sort: r.sort,
      }))).select('id'));
    }
    if (step) await next(); else router.back();
  });
  const addOwn = () => {
    setData([...rows, { key: `yeni-${rows.length}`, code: null, custom_name: custom.trim(), audience: tab, minutes: 30, price: null, on: true, sort: 1000 + rows.length, changed: true }]);
    setCustom(''); setAdding(false);
  };
  const list = rows.filter((r) => r.audience === tab);

  return (
    <Screen back step={step} title={t.servicesTitle} sub={step ? t.setupServices : t.servicesSub}
      footer={<><ErrorBox text={error} /><Btn title={step ? t.next : `${t.save} (${t.selected(count)})`} detail={step ? t.services_n(count) : undefined} busy={busy} disabled={!count} onPress={save} /></>}>
      {shop.kind === 'both' && (
        <Segment value={tab} onChange={setTab} options={[['women', t.womenServices], ['men', t.menServices]]} />)}
      <View>
        {list.map((r, i) => (
          <Check key={r.key} title={serviceName(r)} on={r.on} last={i === list.length - 1} onPress={() => set(r.key, { on: !r.on })}
            right={r.on && <View style={{ flexDirection: 'row', gap: 6 }}>
              <Select small label={serviceName(r)} value={`${r.minutes} ${t.min}`} options={lengths} onChange={(v) => set(r.key, { minutes: parseInt(v, 10) })} />
              {showPrices && <Chip on={false} title={r.price != null ? money(r.price) : t.writePrice} label={`${serviceName(r)}, ${t.price}`} onPress={() => { setPricing(r.key); setAmount(r.price != null ? String(r.price).replace('.', ',') : ''); }} />}
            </View>} />))}
      </View>
      <Btn tone="plain" title={t.ownService} onPress={() => setAdding(true)} />
      <Sheet open={!!pricing} onClose={() => setPricing(null)} title={serviceName(rows.find((r) => r.key === pricing) ?? {})}>
        <Field label={t.price} placeholder={t.priceHint} value={amount} onChangeText={(x) => setAmount(x.replace(/[^\d.,]/g, ''))} keyboardType="decimal-pad" maxLength={10} autoFocus />
        <Btn title={t.ok} onPress={() => { const n = parseFloat(amount.replace(/\./g, '').replace(',', '.')); set(pricing!, { price: Number.isFinite(n) ? n : null }); setPricing(null); }} />
      </Sheet>
      <Sheet open={adding} onClose={() => setAdding(false)} title={t.ownService}>
        <Field label={t.serviceName} value={custom} onChangeText={setCustom} maxLength={60} autoFocus />
        <Btn title={t.add} disabled={!custom.trim()} onPress={addOwn} />
      </Sheet>
    </Screen>
  );
}
