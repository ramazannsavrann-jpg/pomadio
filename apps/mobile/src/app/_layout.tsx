import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ReadexPro_400Regular } from '@expo-google-fonts/readex-pro/400Regular';
import { ReadexPro_600SemiBold } from '@expo-google-fonts/readex-pro/600SemiBold';
import { useFonts } from 'expo-font';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CustomerProvider, useCustomer } from '../lib/customer';
import { SessionProvider, useSession } from '../lib/session';
import { PushProvider } from '../lib/push';
import { UpdateBar } from '../lib/updates';
import { Theme } from '../lib/theme';
import { Loading } from '../lib/ui';

export default function Layout() {
  return (
    <SafeAreaProvider>
      <SessionProvider><PushProvider><CustomerProvider><Shell /></CustomerProvider></PushProvider></SessionProvider>
    </SafeAreaProvider>
  );
}

function Shell() {
  const [fonts, failed] = useFonts({ ReadexPro_400Regular, ReadexPro_600SemiBold });
  const { shop } = useSession();
  const me = useCustomer();
  const dark = shop ? shop.kind === 'men' : me.mode === 'customer' && me.audience === 'men';
  return (
    <Theme dark={dark}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        {(fonts || failed) && me.ready ? <Routes /> : <Loading />}
        <UpdateBar />
      </View>
    </Theme>
  );
}

function Routes() {
  const { ready, session, shop, isOwner } = useSession();
  if (!ready) return <Loading />;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="find" />
      <Stack.Screen name="browse" />
      <Stack.Screen name="book/[slug]" />
      <Stack.Protected guard={!session}><Stack.Screen name="login" /></Stack.Protected>
      <Stack.Protected guard={!!session && !shop}>
        <Stack.Screen name="new-shop" />
        <Stack.Screen name="join" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="visit/[id]" />
        <Stack.Screen name="visits" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="rate/[id]" />
      </Stack.Protected>
      <Stack.Protected guard={!!shop}>
        <Stack.Screen name="agenda" options={{ animation: 'none' }} />
        <Stack.Screen name="manual" />
        <Stack.Screen name="settings" options={{ animation: 'none' }} />
      </Stack.Protected>
      <Stack.Protected guard={isOwner}>
        <Stack.Screen name="setup" options={{ animation: 'none' }} />
        <Stack.Screen name="share" />
        <Stack.Screen name="customers" options={{ animation: 'none' }} />
        <Stack.Screen name="team" options={{ animation: 'none' }} />
        <Stack.Screen name="services" />
        <Stack.Screen name="hours" />
        <Stack.Screen name="address" />
        <Stack.Screen name="staff/[id]" />
      </Stack.Protected>
    </Stack>
  );
}
