import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useSession, useShop } from './session';
import { run, supabase } from './supabase';

export const setupRoutes: Href[] = ['/services?setup=1', '/hours?setup=1', '/team?setup=1', '/address?setup=1', '/share?setup=1'];

/** Aynı ekran hem ilk kurulumda hem ayarlardan açılır. step yalnız kurulumda doludur. */
export function useSetup(n: number) {
  const shop = useShop();
  const { reload } = useSession();
  const on = useLocalSearchParams<{ setup?: string }>().setup === '1';
  /** Adımı bitirir ve sıradakini açar. Dükkanın ne zaman görüneceğine veritabanı karar verir. */
  const next = async () => {
    await run(supabase.rpc('complete_setup_step', { p_shop: shop.id, p_step: n }));
    await reload();
    if (n < setupRoutes.length) return router.push(setupRoutes[n]);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/agenda');
  };
  return { step: on ? n : undefined, next };
}
