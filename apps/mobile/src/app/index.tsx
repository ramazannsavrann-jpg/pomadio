import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useSession } from '../lib/session';
import { supabase } from '../lib/supabase';
import { t } from '../lib/texts';
import { Btn, ErrorBox, Screen, Txt } from '../lib/ui';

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
    <Screen title={t.appName} sub={t.welcome} footer={<>
      {soon && <Txt style={{ textAlign: 'center' }}>{t.customerSoon}</Txt>}
      <Btn title={t.iAmCustomer} onPress={() => setSoon(true)} />
      <Btn tone="plain" title={t.iAmShop} onPress={() => router.push('/login')} />
    </>}>{null}</Screen>
  );
}
