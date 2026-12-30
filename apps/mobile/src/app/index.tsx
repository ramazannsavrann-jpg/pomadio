import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { Btn, C, ErrorBox, Screen, Txt } from '../lib/ui';

export default function Home() {
  const { session, shop, failed, reload } = useSession();
  const [soon, setSoon] = useState(false);
  if (shop) return <Redirect href="/agenda" />;
  if (session) {
    return (
      <Screen title={t.newShop} sub={t.newShopSub}>
        <ErrorBox text={failed ? t.error.network : null} onRetry={reload} />
        <Btn title={t.newShop} onPress={() => router.push('/new-shop')} />
        <Btn tone="plain" title={t.joinWithCode} onPress={() => router.push('/join')} />
        <Btn tone="plain" title={t.logout} onPress={() => supabase.auth.signOut()} />
      </Screen>
    );
  }
  return (
    <View style={s.page}>
      <View style={{ gap: 6 }}>
        <Txt style={s.brand} accessibilityRole="header">{t.appName}</Txt>
        <Txt style={{ color: '#C5D0E4', fontSize: 18 }}>{t.welcome}</Txt>
      </View>
      <View style={{ gap: 12 }}>
        {soon && <Txt style={{ color: '#fff' }}>{t.customerSoon}</Txt>}
        <Btn title={t.iAmCustomer} onPress={() => setSoon(true)} />
        <Btn tone="plain" title={t.iAmShop} onPress={() => router.push('/login')} />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.ink, padding: 24, paddingTop: 120, paddingBottom: 48, justifyContent: 'space-between', width: '100%' },
  brand: { color: '#fff', fontSize: 48, lineHeight: 56, fontWeight: '800' },
});
