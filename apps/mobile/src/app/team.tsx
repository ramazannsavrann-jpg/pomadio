import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Bar } from '../lib/bar';
import { useLoad } from '../lib/data';
import { useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import type { Staff } from '../lib/types';
import { Btn, C, Card, ErrorBox, Field, Screen, Sheet, Txt, useAction } from '../lib/ui';

export default function Team() {
  const shop = useShop();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const { busy, error, act } = useAction();
  const { data, error: loadError, reload } = useLoad(async () => {
    const [people, services, links] = await Promise.all([
      run(supabase.from('staff').select('*').eq('shop_id', shop.id).order('sort').order('created_at')) as Promise<Staff[]>,
      run(supabase.from('services').select('id').eq('shop_id', shop.id).eq('active', true)),
      run(supabase.from('staff_services').select('staff_id, service_id').eq('shop_id', shop.id)),
    ]);
    const live = new Set(services.map((x) => x.id));
    return people.map((p) => {
      const n = links.filter((l) => l.staff_id === p.id && live.has(l.service_id)).length;
      return { ...p, line: p.all_services ? t.allServices : n ? t.someServices(n, live.size) : t.noServices };
    });
  }, [shop.id]);

  const add = () => act(async () => {
    const [row] = await run(supabase.from('staff').insert({ shop_id: shop.id, name: name.trim() }).select('id'));
    setAdding(false); setName('');
    router.push(`/staff/${row.id}`);
  });

  return (
    <Screen title={t.staffTitle} sub={t.staffSub} bar={<Bar at="team" />}
      footer={<Btn title={t.addStaff} onPress={() => setAdding(true)} />}>
      <ErrorBox text={loadError} onRetry={reload} />
      {data?.map((p) => (
        <Pressable key={p.id} accessibilityRole="button" onPress={() => router.push(`/staff/${p.id}`)}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', opacity: p.active ? 1 : 0.6 }}>
            <View style={{ flex: 1 }}>
              <Txt kind="h2">{p.name}</Txt>
              <Txt kind="soft">{p.active ? p.line : t.inactive}</Txt>
            </View>
            <Txt style={{ fontSize: 26, lineHeight: 30, color: C.blueInk }}>›</Txt>
          </Card>
        </Pressable>))}
      <Sheet open={adding} onClose={() => setAdding(false)} title={t.addStaff}>
        <Field label={t.staffName} value={name} onChangeText={setName} maxLength={60} autoFocus />
        <ErrorBox text={error} />
        <Btn title={t.add} busy={busy} disabled={!name.trim()} onPress={add} />
      </Sheet>
    </Screen>
  );
}
