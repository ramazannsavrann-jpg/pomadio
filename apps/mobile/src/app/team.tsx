import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Bar } from '../lib/bar';
import { useLoad } from '../lib/data';
import { useShop } from '../lib/session';
import { useSetup } from '../lib/setup';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { useC } from '../lib/theme';
import type { Score, Staff } from '../lib/types';
import { Btn, Card, ErrorBox, Field, Icon, Points, Round, Row, Screen, Sheet, Tin, Txt, useAction } from '../lib/ui';

export default function Team() {
  const C = useC();
  const shop = useShop();
  const { step, next } = useSetup(3);
  const go = useAction();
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

  const count = data?.people.filter((p) => p.active).length ?? 0;

  return (
    <Screen {...step ? { back: true, step, title: t.setupStaff, sub: t.setupStaffSub } : { title: t.staffTitle, bar: <Bar at="team" /> }}
      right={!step && <Round main icon="plus" label={t.addStaff} onPress={() => setAdding(true)} />}
      footer={step && <><ErrorBox text={go.error} /><Btn title={count > 1 ? t.next : t.alone} detail={count > 1 ? t.people(count) : undefined} busy={go.busy} disabled={!count} onPress={() => go.act(next)} /></>}>
      <ErrorBox text={loadError} onRetry={reload} />
      <View>
        {data?.people.map((p, i) => (
          <Row key={p.id} label={p.name} onPress={() => router.push(`/staff/${p.id}?i=${i}`)}>
            <View style={{ opacity: p.active ? 1 : 0.5 }}><Tin name={p.name} i={i} size={56} /></View>
            <View style={{ flex: 1 }}>
              <Txt kind="h2">{p.name}</Txt>
              <Txt kind="soft">{p.active ? p.line : t.inactive}</Txt>
            </View>
            {step ? <Icon name="next" size={20} color={C.mut} /> : <Points s={p.score} />}
          </Row>))}
      </View>
      {step && data && <Btn tone="plain" title={`+ ${t.addStaff}`} onPress={() => setAdding(true)}
        style={{ backgroundColor: 'transparent', borderWidth: 2, borderStyle: 'dashed', borderColor: C.mut }} />}
      {!step && data && <>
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
