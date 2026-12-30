import { router } from 'expo-router';
import { View } from 'react-native';
import { useLoad } from '../lib/data';
import { dayLabel } from '../lib/day';
import { usePush } from '../lib/push';
import { run, supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import type { Visit } from '../lib/types';
import { Btn, ErrorBox, Icon, Row, Screen, Txt } from '../lib/ui';

export default function Visits() {
  const { supported, logout } = usePush();
  const { data, error, reload } = useLoad(async () => await run(supabase.rpc('my_appointments')) as Visit[], []);
  return (
    <Screen back title={t.myVisits} footer={<Btn tone="plain" title={t.logout} onPress={async () => { await logout(); router.dismissTo('/'); }} />}>
      {supported && <Btn small tone="plain" title={t.notifications} onPress={() => router.push('/notifications')} style={{ alignSelf: 'flex-start' }} />}
      <ErrorBox text={error} onRetry={reload} />
      {data?.length === 0 && <Txt kind="soft">{t.noVisits}</Txt>}
      <View>
        {data?.map((v) => (
          <Row key={v.id} label={`${v.shop_name}, ${dayLabel(v.local_day)} ${v.starts}`} onPress={() => router.push(`/visit/${v.id}`)}>
            <View style={{ flex: 1 }}>
              <Txt kind="strong" style={{ fontSize: 18 }}>{dayLabel(v.local_day)}, {v.starts}</Txt>
              <Txt kind="soft">{v.shop_name}, {t.visitShort[v.status]}</Txt>
            </View>
            <Icon name="next" size={20} />
          </Row>))}
      </View>
    </Screen>
  );
}
