import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from './session';
import { t } from './texts';
import { C } from './ui';

export function Bar({ at }: { at: 'agenda' | 'team' | 'settings' }) {
  const { isOwner } = useSession();
  const insets = useSafeAreaInsets();
  const tabs = [['agenda', t.tabToday], ...(isOwner ? [['team', t.tabStaff]] : []), ['settings', t.tabSettings]];
  return (
    <View style={[s.bar, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {tabs.map(([id, title]) => (
        <Pressable key={id} accessibilityRole="tab" aria-selected={id === at} style={[s.tab, id === at && s.on]}
          onPress={() => id !== at && router.replace(`/${id}` as Href)}>
          <Text style={[s.text, id === at && { color: C.blueInk }]}>{title}</Text>
        </Pressable>))}
    </View>
  );
}
const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line },
  tab: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderTopWidth: 3, borderTopColor: 'transparent' },
  on: { borderTopColor: C.blue },
  text: { fontSize: 15, fontWeight: '800', color: C.soft },
});
