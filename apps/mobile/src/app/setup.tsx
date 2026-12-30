import { router } from 'expo-router';
import { View } from 'react-native';
import { setupRoutes } from '../lib/setup';
import { useShop } from '../lib/session';
import { supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { useC } from '../lib/theme';
import { Btn, Icon, Row, Screen, Txt } from '../lib/ui';

/** Dükkan açılınca gelen 5 adımlık yönlendirme. Yarıda kalırsa uygulama yeniden buradan açılır. */
export default function Setup() {
  const C = useC();
  const done = useShop().setup_step;
  const go = (i: number) => router.push(setupRoutes[Math.min(i, setupRoutes.length - 1)]);
  return (
    <Screen title={t.setupTitle} sub={t.setupSub}
      top={<View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt kind="h2" style={{ flex: 1 }}>{t.appName}</Txt>
        <Btn small tone="plain" title={t.logout} onPress={() => supabase.auth.signOut()} />
      </View>}
      footer={<Btn title={done ? t.next : t.start} onPress={() => go(done)} />}>
      <View>
        {t.setupSteps.map((x, i) => {
          const ok = i < done;
          return (
            <Row key={x} label={ok ? `${x}, ${t.stepDone}` : x} onPress={i <= done ? () => go(i) : undefined}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: ok ? C.act : C.soft, alignItems: 'center', justifyContent: 'center' }}>
                {ok ? <Icon name="check" size={20} w={3} color={C.actInk} /> : <Txt kind="strong">{i + 1}</Txt>}
              </View>
              <Txt kind={i <= done ? 'strong' : 'soft'} style={{ flex: 1, fontSize: 18 }}>{x}</Txt>
            </Row>);
        })}
      </View>
    </Screen>
  );
}
