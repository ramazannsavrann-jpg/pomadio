import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';
import { directionsUrl } from './place';
import { useSession } from './session';
import { run, supabase } from './supabase';
import { errorText, t } from './texts';
import { useC } from './theme';
import type { Visit } from './types';
import { Btn, Card, ErrorBox, Txt, useAction } from './ui';

export type Device = {
  id: string; on_request: boolean; on_expiring: boolean; on_cancel: boolean; on_reply: boolean; on_change: boolean; remind_minutes: number;
};
const native = Platform.OS !== 'web';
/** Tarayıcı denemesi için sahte telefon kaydı. Mağaza sürümünde bu değişken verilmez. */
const fake = !native && process.env.EXPO_PUBLIC_FAKE_PUSH === '1';
const KEY = 'pomadio.push'; // 'yes' | 'no': bu telefonda daha önce verilen cevap

async function getToken(ask: boolean): Promise<string | null> {
  if (fake) {
    let x = await AsyncStorage.getItem(`${KEY}.fake`);
    if (!x) await AsyncStorage.setItem(`${KEY}.fake`, x = `ExponentPushToken[yerel-${Date.now()}]`);
    return x;
  }
  if (Platform.OS === 'android') {
    // Android 13 ve üstü izni ancak kanal varken sorar
    await Notifications.setNotificationChannelAsync('default', { name: t.notifications, importance: Notifications.AndroidImportance.HIGH });
    await Notifications.setNotificationChannelAsync('requests', { name: t.nRequest, importance: Notifications.AndroidImportance.MAX, vibrationPattern: [0, 250, 200, 250] });
  }
  let { granted } = await Notifications.getPermissionsAsync();
  if (!granted && ask) ({ granted } = await Notifications.requestPermissionsAsync());
  if (!granted) return null;
  // Uygulama kapalıyken arka planda düğme çalıştırmak iPhone'da olmuyor; düğme uygulamayı açar ve işi bitirir
  await Notifications.setNotificationCategoryAsync('request', [
    { identifier: 'reject', buttonTitle: t.reject, options: { opensAppToForeground: true, isDestructive: true } },
    { identifier: 'approve', buttonTitle: t.approve, options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync('reminder', [{ identifier: 'directions', buttonTitle: t.directions, options: { opensAppToForeground: true } }]);
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) throw new Error('push_unavailable');
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

type Value = {
  supported: boolean; device: Device | null; shouldAsk: boolean;
  enable: () => Promise<void>; later: () => void; set: (p: Partial<Device>) => Promise<void>; logout: () => Promise<void>;
};
const Ctx = createContext<Value>(null!);
export const usePush = () => useContext(Ctx);

export function PushProvider({ children }: { children: ReactNode }) {
  const user = useSession().session?.user.id;
  const [device, setDevice] = useState<Device | null>(null);
  const [answer, setAnswer] = useState<string | null | undefined>(undefined);
  const supported = native || fake;

  const register = useCallback(async (ask: boolean) => {
    const token = await getToken(ask);
    if (!token) return false;
    setDevice(await run(supabase.rpc('register_device', { p_token: token, p_platform: Platform.OS, p_lang: t.locale.slice(0, 2) })) as Device);
    return true;
  }, []);
  const remember = useCallback((x: 'yes' | 'no') => { setAnswer(x); AsyncStorage.setItem(KEY, x).catch(() => {}); }, []);

  // Daha önce "Haber ver" dendiyse her açılışta sessizce yenilenir: telefon kaydı zamanla değişebilir
  useEffect(() => {
    let live = true;
    setDevice(null);
    AsyncStorage.getItem(KEY).catch(() => null).then((x) => {
      if (!live) return;
      setAnswer(x);
      if (x === 'yes' && user && supported) register(false).catch(() => {});
    });
    return () => { live = false; };
  }, [user, register, supported]);

  const value = useMemo<Value>(() => ({
    supported, device, shouldAsk: supported && !!user && answer === null,
    enable: async () => {
      if (!await register(true)) { remember('no'); throw new Error('push_denied'); }
      remember('yes');
    },
    later: () => remember('no'),
    set: async (p) => {
      if (!device) return;
      const [row] = await run(supabase.from('push_devices').update(p).eq('id', device.id).select('*'));
      setDevice(row as Device);
    },
    // Önce telefon kaydı silinir: çıkan hesabın haberleri bu telefona düşmesin
    logout: async () => {
      if (device) await supabase.from('push_devices').delete().eq('id', device.id);
      await supabase.auth.signOut();
    },
  }), [supported, user, device, answer, register, remember]);
  return <Ctx.Provider value={value}>{children}{native ? <Taps /> : fake && <FakeTaps />}</Ctx.Provider>;
}

type Tap = { kind?: string; id?: string; day?: string };
/** Bildirime ya da üstündeki düğmeye dokununca */
async function open(action: string, data: Tap) {
  const { kind, id, day } = data;
  if (!id) return;
  if (kind === 'request' || kind === 'booking' || kind === 'expiring' || kind === 'left') {
    try {
      if (action === 'approve' || action === 'reject') await run(supabase.rpc('decide_appointment', { p_id: id, p_approve: action === 'approve' }));
    } catch (e) {
      if (native) Alert.alert(t.newRequest, errorText(e));
    }
    return router.dismissTo({ pathname: '/agenda', params: { day, at: Date.now() } }); // at: aynı güne ikinci dokunuş da açsın
  }
  router.navigate(`/visit/${id}`);
  if (action !== 'directions') return;
  const [v] = await run(supabase.rpc('my_appointments', { p_id: id })) as Visit[];
  if (v) await Linking.openURL(directionsUrl(v));
}

function Taps() {
  const { ready, loading, session } = useSession();
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    // Uygulama açıkken gelen haber de görünür
    Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
  }, []);
  useEffect(() => {
    if (!last || !ready || loading || !session) return;
    Notifications.clearLastNotificationResponse(); // aynı dokunuş ikinci kez işlenmez
    open(last.actionIdentifier, last.notification.request.content.data as Tap).catch(() => {});
  }, [last, ready, loading, session]);
  return null;
}
function FakeTaps() {
  useEffect(() => {
    const on = (e: Event) => { const { action, data } = (e as CustomEvent).detail; open(action, data).catch(() => {}); };
    window.addEventListener('pomadio-push', on);
    return () => window.removeEventListener('pomadio-push', on);
  }, []);
  return null;
}

/** İzin, neden gerektiği anlaşıldığı anda bir kez sorulur. Sonra Bildirimler ekranından açılır. */
export function AskPush({ title, sub }: { title: string; sub: string }) {
  const C = useC();
  const { shouldAsk, enable, later } = usePush();
  const { busy, error, act } = useAction();
  if (!shouldAsk && !error) return null;
  return (
    <Card>
      <Txt kind="h2">{title}</Txt>
      <Txt kind="soft" style={{ fontSize: 17, lineHeight: 25 }}>{sub}</Txt>
      <ErrorBox text={error} />
      {shouldAsk && <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <Btn small tone="plain" title={t.notNow} onPress={later} style={{ flex: 1, minHeight: 50, backgroundColor: C.bg }} />
        <Btn small title={t.notifyMe} busy={busy} onPress={() => act(enable)} style={{ flex: 1, minHeight: 50 }} />
      </View>}
    </Card>
  );
}
