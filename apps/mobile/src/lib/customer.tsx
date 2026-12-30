import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Audience } from './types';

/** Müşterinin bu telefondaki seçimleri. Hesap açmadan da çalışır. */
type Choice = {
  mode: 'customer' | 'shop' | null; audience: Audience; region: string | null; district: string | null;
  slug: string | null; staff: string | null; phone: string; asked: string[];
};
const empty: Choice = { mode: null, audience: 'women', region: null, district: null, slug: null, staff: null, phone: '', asked: [] };
const KEY = 'pomadio.customer';
const Ctx = createContext<Choice & { ready: boolean; set: (p: Partial<Choice>) => void }>(null!);
export const useCustomer = () => useContext(Ctx);

export function CustomerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Choice | null>(null);
  const last = useRef(empty);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((x) => (x ? { ...empty, ...JSON.parse(x) } : empty)).catch(() => empty)
      .then((x: Choice) => { last.current = x; setState(x); });
  }, []);
  const set = useCallback((p: Partial<Choice>) => {
    last.current = { ...last.current, ...p };
    setState(last.current);
    AsyncStorage.setItem(KEY, JSON.stringify(last.current)).catch(() => {});
  }, []);
  const value = useMemo(() => ({ ...(state ?? empty), ready: !!state, set }), [state, set]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
