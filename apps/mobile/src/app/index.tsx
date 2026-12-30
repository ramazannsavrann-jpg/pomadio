import { Redirect, router } from 'expo-router';
import { useCustomer } from '../lib/customer';
import { usePush } from '../lib/push';
import { useSession } from '../lib/session';
import { t } from '../lib/texts';
import { Btn, ErrorBox, Loading, Screen, STEPS } from '../lib/ui';

export default function Home() {
  const { session, shop, isOwner, loading, failed, reload } = useSession();
  const { logout } = usePush();
  const { ready, mode, slug, set } = useCustomer();
  if (!ready || loading) return <Loading />;
  if (shop) return <Redirect href={isOwner && shop.setup_step < STEPS ? '/setup' : '/agenda'} />;
  if (mode === 'customer') return <Redirect href={slug ? `/book/${slug}` : '/find'} />;
  if (session && mode === 'shop') {
    return (
      <Screen title={t.newShop} sub={t.newShopSub}>
        <ErrorBox text={failed ? t.error.network : null} onRetry={reload} />
        <Btn title={t.newShop} onPress={() => router.push('/new-shop')} />
        <Btn tone="plain" title={t.joinWithCode} onPress={() => router.push('/join')} />
        <Btn tone="plain" title={t.iAmCustomer} onPress={() => set({ mode: 'customer' })} />
        <Btn tone="plain" title={t.logout} onPress={logout} />
      </Screen>
    );
  }
  return (
    <Screen title={t.appName} sub={t.welcome} footer={<>
      <Btn title={t.iAmCustomer} onPress={() => set({ mode: 'customer' })} />
      <Btn tone="plain" title={t.iAmShop} onPress={() => { set({ mode: 'shop' }); if (!session) router.push('/login'); }} />
    </>}>{null}</Screen>
  );
}
