import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { t } from './texts';
import { Btn, Txt } from './ui';

/**
 * Mağazaya gitmeden gelen küçük düzeltmeler. Açılışta arka planda iner, kullanıcı "Yenile"ye
 * basınca veya uygulamayı yeniden açınca geçerli olur. İş yaparken ekran kendiliğinden yenilenmez.
 */
export function UpdateBar() {
  const { isUpdatePending } = Updates.useUpdates();
  useEffect(() => {
    if (!Updates.isEnabled) return;
    let last = Date.now();
    const sub = AppState.addEventListener('change', async (s) => {
      if (s !== 'active' || Date.now() - last < 60 * 60 * 1000) return;
      last = Date.now();
      try {
        if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
      } catch { /* internet yoksa sonraki açılışta denenir */ }
    });
    return () => sub.remove();
  }, []);
  if (!isUpdatePending) return null;
  return (
    <View style={s.bar}>
      <Txt style={{ color: '#fff', flex: 1 }}>{t.updateReady}</Txt>
      <Btn small title={t.updateNow} onPress={() => Updates.reloadAsync()} />
    </View>
  );
}
const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: '#14213D' },
});
