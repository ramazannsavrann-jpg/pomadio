import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { Bar } from '../lib/bar';
import { useLoad } from '../lib/data';
import { usePush } from '../lib/push';
import { useSession, useShop } from '../lib/session';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import type { Score } from '../lib/types';
import { Btn, Card, ErrorBox, Icon, Points, Row, Screen, Toggle, Txt, useAction } from '../lib/ui';

const Go = ({ title, to }: { title: string; to: Href }) => (
  <Row label={title} onPress={() => router.push(to)}>
    <Txt kind="strong" style={{ flex: 1, fontSize: 18 }}>{title}</Txt>
    <Icon name="next" size={20} />
  </Row>
);

export default function Settings() {
  const shop = useShop();
  const { isOwner, reload } = useSession();
  const { supported, logout } = usePush();
  const { error, act } = useAction();
  const { data: mine } = useLoad(async () =>
    isOwner ? null : (await run(supabase.rpc('scores', { p_shop: shop.id })) as Score[]).find((s) => s.staff_id) ?? null, [shop.id, isOwner]);
  const set = (p: object) => act(async () => {
    await run(supabase.from('shops').update(p).eq('id', shop.id).select('id'));
    await reload();
  });
  return (
    <Screen title={shop.name} sub={`${shop.district}, ${shop.region}`} bar={<Bar at="settings" />}>
      <ErrorBox text={error} />
      {isOwner ? <>
        <View>
          <Go title={t.services} to="/services" />
          <Go title={t.hours} to="/hours" />
          <Go title={t.addressTitle} to="/address" />
          <Go title={t.myQr} to="/share" />
          {supported && <Go title={t.notifications} to="/notifications" />}
        </View>
        <Card style={{ paddingVertical: 10, gap: 0 }}>
          <Toggle title={t.staffChoice} on={shop.staff_choice} onChange={(staff_choice) => set({ staff_choice })} />
          <Toggle title={t.autoApprove} on={shop.auto_approve} onChange={(auto_approve) => set({ auto_approve })} />
        </Card>
      </> : <>
        {mine && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}><Txt kind="h2">{t.myScore}</Txt><Txt kind="soft">{t.myScoreSub}</Txt></View>
            <Points s={mine} />
          </View>)}
        {supported && <View><Go title={t.notifications} to="/notifications" /></View>}
      </>}
      <Btn tone="plain" title={t.logout} onPress={logout} />
    </Screen>
  );
}
