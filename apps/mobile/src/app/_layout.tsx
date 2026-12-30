import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from '../lib/session';
import { UpdateBar } from '../lib/updates';
import { Loading } from '../lib/ui';

export default function Layout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SessionProvider>
        <View style={{ flex: 1 }}>
          <Routes />
          <UpdateBar />
        </View>
      </SessionProvider>
    </SafeAreaProvider>
  );
}

function Routes() {
  const { ready, session, shop, isOwner } = useSession();
  if (!ready) return <Loading />;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={!session}><Stack.Screen name="login" /></Stack.Protected>
      <Stack.Protected guard={!!session && !shop}>
        <Stack.Screen name="new-shop" />
        <Stack.Screen name="join" />
      </Stack.Protected>
      <Stack.Protected guard={!!shop}>
        <Stack.Screen name="agenda" options={{ animation: 'none' }} />
        <Stack.Screen name="manual" />
        <Stack.Screen name="settings" options={{ animation: 'none' }} />
      </Stack.Protected>
      <Stack.Protected guard={isOwner}>
        <Stack.Screen name="team" options={{ animation: 'none' }} />
        <Stack.Screen name="services" />
        <Stack.Screen name="hours" />
        <Stack.Screen name="staff/[id]" />
      </Stack.Protected>
    </Stack>
  );
}
