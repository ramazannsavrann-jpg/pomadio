import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Bar } from '../lib/bar';
import { useLoad } from '../lib/data';
import { useSession, useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { serviceName, t } from '../lib/texts';
import type { Away, Customer } from '../lib/types';
import { ErrorBox, Field, Round, Row, Screen, Segment, Txt } from '../lib/ui';

export default function Customers() {
  const shop = useShop();
  const { reload: reloadShop } = useSession();
  const [tab, setTab] = useState<'away' | 'all'>('away');
  const [days, setDays] = useState(shop.inactive_days);
  const [q, setQ] = useState('');
  const { data, error, reload } = useLoad(async () => {
    const [away, all] = await Promise.all([
      run(supabase.rpc('inactive_customers', { p_shop: shop.id, p_days: days })) as Promise<Away[]>,
      run(supabase.from('customers').select('id, name, phone').eq('shop_id', shop.id).order('name').limit(1000)) as Promise<Customer[]>,
    ]);
    return { away, all };
  }, [shop.id, days]);
  const step = async (n: number) => {
    const next = Math.min(730, Math.max(5, days + n));
    setDays(next);
    // seçilen gün sayısı dükkanın ayarı olarak kalır
    await supabase.from('shops').update({ inactive_days: next }).eq('id', shop.id);
    reloadShop();
  };
  const low = (x: string) => x.toLocaleLowerCase(t.locale);
  const all = data?.all.filter((c) => low(c.name).includes(low(q)) || c.phone?.includes(q)) ?? [];
  const call = (name: string, phone: string | null) => phone && <Round icon="phone" label={`${t.call}: ${name}`} onPress={() => Linking.openURL(`tel:${phone}`)} />;

  return (
    <Screen title={t.customersTitle} bar={<Bar at="customers" />}>
      <Segment value={tab} onChange={setTab} options={[['all', t.all], ['away', t.away]]} />
      <ErrorBox text={error} onRetry={reload} />
      {tab === 'away' ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt style={{ flex: 1, fontSize: 18 }}>{t.dayCount}</Txt>
          <Round icon="minus" label={t.less} onPress={() => step(-5)} />
          <Txt kind="h2" style={{ minWidth: 44, textAlign: 'center', fontSize: 26, lineHeight: 34 }}>{days}</Txt>
          <Round icon="plus" label={t.more} onPress={() => step(5)} />
        </View>
        <View>
          {data?.away.length === 0 && <Txt kind="soft">{t.nobodyAway}</Txt>}
          {data?.away.map((c) => (
            <Row key={c.customer_id}>
              <View style={{ flex: 1 }}>
                <Txt kind="strong" style={{ fontSize: 19, lineHeight: 26 }}>{c.name}</Txt>
                <Txt kind="soft">{t.last(serviceName({ code: c.service_code, custom_name: c.service_name }))}</Txt>
              </View>
              <Txt><Txt kind="strong" style={{ fontSize: 21 }}>{c.days_ago}</Txt> {t.daysAgo}</Txt>
              {call(c.name, c.phone)}
            </Row>))}
        </View>
      </> : <>
        <Field label={t.search} value={q} onChangeText={setQ} />
        <View>
          {data && all.length === 0 && <Txt kind="soft">{q ? t.none : t.noCustomers}</Txt>}
          {all.map((c) => (
            <Row key={c.id}>
              <View style={{ flex: 1 }}>
                <Txt kind="strong" style={{ fontSize: 19, lineHeight: 26 }}>{c.name}</Txt>
                {c.phone && <Txt kind="soft">{c.phone}</Txt>}
              </View>
              {call(c.name, c.phone)}
            </Row>))}
        </View>
      </>}
    </Screen>
  );
}
