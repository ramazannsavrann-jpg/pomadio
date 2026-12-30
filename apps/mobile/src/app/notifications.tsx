import { Linking, Platform, View } from 'react-native';
import { usePush, type Device } from '../lib/push';
import { useSession } from '../lib/session';
import { t } from '../lib/texts';
import { Btn, Card, Chip, ErrorBox, Screen, Toggle, Txt, useAction } from '../lib/ui';

type Switch = { [K in keyof Device]: Device[K] extends boolean ? K : never }[keyof Device];

export default function NotificationsPage() {
  const { shop, isOwner } = useSession();
  const { device, enable, set } = usePush();
  const { busy, error, act } = useAction();
  const rows: [Switch, string, string][] = shop
    ? [['on_request', t.nRequest, t.nRequestSub], ['on_expiring', t.nExpiring, t.nExpiringSub], ['on_cancel', t.nCancel, t.nCancelSub]]
    : [['on_reply', t.nReply, t.nReplySub], ['on_change', t.nChange, t.nChangeSub]];

  return (
    <Screen back title={t.notifications} sub={t.thisPhone}>
      <ErrorBox text={error} />
      {!device ? (
        <Card>
          <Txt kind="h2">{t.notifyOff}</Txt>
          <Txt kind="soft" style={{ fontSize: 17, lineHeight: 25 }}>{shop ? t.askShopSub : t.askCustomerSub}</Txt>
          <Btn title={t.notifyMe} busy={busy} onPress={() => act(enable)} />
          {error === t.error.push_denied && Platform.OS !== 'web' && <Btn tone="plain" title={t.openPhoneSettings} onPress={() => Linking.openSettings()} />}
        </Card>
      ) : <>
        <View>
          {rows.map(([key, title, sub]) => <Toggle key={key} line title={title} sub={sub} on={device[key]} onChange={(on) => act(() => set({ [key]: on }))} />)}
        </View>
        {!shop && <>
          <Txt kind="strong" style={{ fontSize: 18, paddingTop: 8 }}>{t.remindMe}</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[30, 60, 0].map((n) => <Chip key={n} title={t.remindAt(n)} label={`${t.remindMe}: ${t.remindAt(n)}`} on={device.remind_minutes === n}
              onPress={() => act(() => set({ remind_minutes: n }))} style={{ flex: 1, minHeight: 50, paddingHorizontal: 4 }} />)}
          </View>
        </>}
        {isOwner && <Card><Txt style={{ fontSize: 17, lineHeight: 25 }}>{t.nStaff}</Txt></Card>}
      </>}
    </Screen>
  );
}
