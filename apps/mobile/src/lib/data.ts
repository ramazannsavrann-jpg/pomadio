import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { errorText } from './texts';

/** Ekran öne gelince yükler; every verilirse ekran açıkken aralıkla tazeler. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], every?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    const mine = ++turn.current; // geç gelen eski yanıt yenisinin üstüne yazmasın
    try {
      const d = await load();
      if (mine === turn.current) { setData(d); setError(null); }
    } catch (e) {
      if (mine === turn.current) setError(errorText(e));
    }
  }, deps);
  useFocusEffect(useCallback(() => {
    reload();
    const id = every ? setInterval(reload, every) : undefined;
    return () => { turn.current++; clearInterval(id); };
  }, [reload, every]));
  return { data, setData, error, reload };
}
