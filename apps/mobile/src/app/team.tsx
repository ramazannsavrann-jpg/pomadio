import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Bar } from '../lib/bar';
import { useLoad } from '../lib/data';
import { useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import type { Score, Staff } from '../lib/types';
import { Btn, Card, ErrorBox, Field, Round, Row, Screen, Sheet, Star, Tin, Txt, useAction } from '../lib/ui';

/** 10 değerlendirmeden önce ortalama gelmez, sunucu boş verir */
export function Points({ s, big }: { s?: Score; big?: boolean }) {
  if (!s?.score) return <Txt kind="soft">{t.fewVotes}</Txt>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: big ? 8 : 4 }}>
      <Star size={big ? 30 : 17} />
      <Txt kind="strong" style={big && { fontSize: 32, lineHeight: 40 }}>{Number(s.score).toLocaleString(t.locale, { minimumFractionDigits: 1 })}</Txt>
      <Txt kind="soft">({s.votes})</Txt>
    </View>
  );
}

export default function Team() {
  const shop = useShop();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const { busy, error, act } = useAction();
  const { data, error: loadError, reload } = useLoad(async () => {
    const [people, services, links, scores] = await Promise.all([
      run(supabase.from('staff').select('*').eq('shop_id', shop.id).order('sort').order('created_at')) as Promise<Staff[]>,
      run(supabase.from('services').select('id').eq('shop_id', shop.id).eq('active', true)),
      run(supabase.from('staff_services').select('staff_id, service_id').eq('shop_id', shop.id)),
      run(supabase.rpc('scores', { p_shop: shop.id })) as Promise<Score[]>,
    ]);
    const live = new Set(services.map((x) => x.id));
    return {
      shop: scores.find((s) => !s.staff_id),
      people: people.map((p) => {
        const n = p.all_services ? live.size : links.filter((l) => l.staff_id === p.id && live.has(l.service_id)).length;
        return { ...p, line: n ? t.giving(n) : t.noServices, score: scores.find((s) => s.staff_id === p.id) };
      }),
    };
  }, [shop.id]);

  const add = () => act(async () => {
    const [row] = await run(supabase.from('staff').insert({ shop_id: shop.id, name: name.trim() }).select('id'));
    setAdding(false); setName('');
    router.push(`/staff/${row.id}`);
  });

  return (
    <Screen title={t.staffTitle} bar={<Bar at="team" />}
      right={<Round main icon="plus" label={t.addStaff} onPress={() => setAdding(true)} />}>
      <ErrorBox text={loadError} onRetry={reload} />
      <View>
        {data?.people.map((p, i) => (
          <Row key={p.id} label={p.name} onPress={() => router.push(`/staff/${p.id}?i=${i}`)}>
            <View style={{ opacity: p.active ? 1 : 0.5 }}><Tin name={p.name} i={i} size={56} /></View>
            <View style={{ flex: 1 }}>
              <Txt kind="h2">{p.name}</Txt>
              <Txt kind="soft">{p.active ? p.line : t.inactive}</Txt>
            </View>
            <Points s={p.score} />
          </Row>))}
      </View>
      {data && <>
        <Card><Txt style={{ fontSize: 17, lineHeight: 25 }}>{t.scoreInfo}</Txt></Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 6 }}>
          <View style={{ flex: 1 }}><Txt kind="h2">{t.shopScore}</Txt><Txt kind="soft">{t.shopScoreSub}</Txt></View>
          <Points big s={data.shop} />
        </View>
      </>}
      <Sheet open={adding} onClose={() => setAdding(false)} title={t.addStaff}>
        <Field label={t.staffName} value={name} onChangeText={setName} maxLength={60} autoFocus />
        <ErrorBox text={error} />
        <Btn title={t.add} busy={busy} disabled={!name.trim()} onPress={add} />
      </Sheet>
    </Screen>
  );
}
