import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { run, supabase } from './supabase';
import type { Shop } from './types';

type Value = {
  ready: boolean; loading: boolean; session: Session | null; shop: Shop | null; isOwner: boolean;
  failed: boolean; reload: () => Promise<void>;
};
const Ctx = createContext<Value>(null!);
export const useSession = () => useContext(Ctx);
/** Dükkan ekranlarında kullanılır, dükkan yoksa bu ekranlara girilemez. */
export const useShop = () => useContext(Ctx).shop!;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [shop, setShop] = useState<Shop | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false); // ilk açılıştan sonra ekranlar sökülmez, yarım kalan seçim korunur
  const user = session?.user.id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const reload = useCallback(async () => {
    if (!user) return setShop(null);
    try {
      const rows = await run(supabase.from('shops').select('*').order('created_at').limit(1));
      setShop((rows[0] as Shop) ?? null);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [user]);

  useEffect(() => {
    if (session === undefined) return;
    setShop(undefined);
    reload().finally(() => setReady(true));
  }, [session === undefined, reload]);

  return (
    <Ctx.Provider value={{
      ready, loading: session === undefined || (shop === undefined && !failed), session: session ?? null, shop: shop ?? null,
      isOwner: !!shop && shop.owner_id === user, failed, reload,
    }}>{children}</Ctx.Provider>
  );
}
