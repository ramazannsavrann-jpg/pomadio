import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useLoad } from '../../lib/data';
import { dayLabel, timeIn, todayIn } from '../../lib/day';
import { Address } from '../../lib/place';
import { AskPush } from '../../lib/push';
import { run, supabase } from '../../lib/supabase';
import { money, serviceName, showPrices, t } from '../../lib/texts';
import { useC } from '../../lib/theme';
import type { Visit } from '../../lib/types';
import { Btn, Card, ErrorBox, Icon, Loading, Row, Screen, Txt, useAction } from '../../lib/ui';

export default function VisitPage() {
  const C = useC();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [sure, setSure] = useState(false);
  const { busy, error, act } = useAction();
  const { data: v, error: loadError, reload } = useLoad(async () => (await run(supabase.rpc('my_appointments', { p_id: id })) as Visit[])[0] ?? null, [id], 10_000);
  if (!v) return loadError ? <Screen back title={t.yourVisit}><ErrorBox text={loadError} onRetry={reload} /></Screen> : <Loading />;
  const live = v.status === 'pending' || v.status === 'approved';
  const what = serviceName({ code: v.service_code, custom_name: v.service_name });
  const cancel = () => act(async () => { await run(supabase.rpc('cancel_appointment', { p_id: v.id })); setSure(false); await reload(); });

  return (
    <Screen back title={t.visitState[v.status](v.shop_name)} footer={<>
      <ErrorBox text={error} />
      {v.can_cancel && v.status === 'approved' && !sure && <Txt kind="soft" style={{ textAlign: 'center' }}>{t.cancelUntil(timeIn(v.cancel_by, v.timezone))}</Txt>}
      {sure && <Txt kind="strong" style={{ textAlign: 'center' }}>{t.cancelMine}</Txt>}
      {v.can_cancel && <Btn tone={sure ? 'danger' : 'plain'} busy={busy} title={sure ? t.yesCancel : v.status === 'pending' ? t.takeBack : t.cancelAppointment} onPress={() => (sure ? cancel() : setSure(true))} />}
      {v.can_rate && <Btn title={t.giveStars} onPress={() => router.push(`/rate/${v.id}`)} />}
      {!live && !v.can_rate && <Btn title={t.bookAgain} onPress={() => router.replace(`/book/${v.slug}`)} />}
    </>}>
      <View>
        <Txt kind="h2">{v.local_day === todayIn(v.timezone) ? t.today : dayLabel(v.local_day)}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Txt kind="h1" style={{ fontSize: 88, lineHeight: 104, letterSpacing: -5, opacity: v.status === 'approved' || v.status === 'done' ? 1 : 0.55 }}>{v.starts}</Txt>
          {v.status === 'approved' && <Icon name="check" size={40} w={3} color={C.star} />}
        </View>
      </View>
      {v.status === 'pending' && <Card><Txt style={{ fontSize: 17, lineHeight: 25 }}>{t.answerBy(timeIn(v.respond_by!, v.timezone))}</Txt></Card>}
      {live && <AskPush title={t.askCustomer} sub={t.askCustomerSub} />}
      <View>
        {[[t.withWho, v.staff_name], [t.what, what], [t.length, `${v.minutes} ${t.min}`], ...(showPrices && v.price != null ? [[t.payAtShop, money(v.price)]] : [])].map(([a, b]) => (
          <Row key={a}><Txt kind="soft" style={{ flex: 1, fontSize: 17 }}>{a}</Txt><Txt kind="strong" style={{ fontSize: 17 }}>{b}</Txt></Row>))}
      </View>
      {live && <Address {...v} />}
      {live && v.phone && <Btn tone="plain" title={t.callShop} onPress={() => Linking.openURL(`tel:${v.phone}`)} />}
    </Screen>
  );
}
