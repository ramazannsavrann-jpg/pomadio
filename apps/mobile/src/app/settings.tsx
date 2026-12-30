import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import { Bar } from '../lib/bar';
import { useSession, useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { Btn, C, Card, ErrorBox, Screen, Toggle, Txt, useAction } from '../lib/ui';

const Go = ({ title, to }: { title: string; to: Href }) => (
  <Pressable accessibilityRole="button" onPress={() => router.push(to)}>
    <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Txt kind="strong" style={{ flex: 1 }}>{title}</Txt>
      <Txt style={{ fontSize: 26, lineHeight: 30, color: C.blueInk }}>›</Txt>
    </Card>
  </Pressable>
);

export default function Settings() {
  const shop = useShop();
  const { isOwner, reload } = useSession();
  const { error, act } = useAction();
  const set = (p: object) => act(async () => {
    await run(supabase.from('shops').update(p).eq('id', shop.id).select('id'));
    await reload();
  });
  return (
    <Screen title={t.settingsTitle} sub={`${shop.name}, ${shop.district}, ${shop.region}`} bar={<Bar at="settings" />}>
      <ErrorBox text={error} />
      {isOwner && <>
        <Go title={t.services} to="/services" />
        <Go title={t.hours} to="/hours" />
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <Toggle title={t.staffChoice} on={shop.staff_choice} onChange={(staff_choice) => set({ staff_choice })} />
          <Toggle title={t.autoApprove} on={shop.auto_approve} onChange={(auto_approve) => set({ auto_approve })} />
        </Card>
      </>}
      <Btn tone="plain" title={t.logout} onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
