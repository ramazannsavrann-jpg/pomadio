import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from './session';
import { t } from './texts';
import { font, useC, useWide } from './theme';
import { Txt } from './ui';

export function Bar({ at }: { at: 'agenda' | 'customers' | 'team' | 'settings' }) {
  const C = useC();
  const wide = useWide();
  const { isOwner } = useSession();
  const insets = useSafeAreaInsets();
  const tabs = [['agenda', t.tabToday], ...(isOwner ? [['customers', t.tabCustomers], ['team', t.tabStaff]] : []), ['settings', t.tabSettings]];
  return (
    <View accessibilityRole="tablist" style={wide
      ? { width: 200, paddingTop: insets.top + 28, paddingLeft: insets.left + 16, paddingRight: 16, gap: 8, borderRightWidth: 1.5, borderRightColor: C.line }
      : { flexDirection: 'row', paddingHorizontal: 8, paddingTop: 10, paddingBottom: insets.bottom + 10, borderTopWidth: 1.5, borderTopColor: C.line, backgroundColor: C.bg }}>
      {wide && <Txt kind="h2" style={{ paddingHorizontal: 16, paddingBottom: 14 }}>{t.appName}</Txt>}
      {tabs.map(([id, title]) => (
        <Pressable key={id} accessibilityRole="tab" accessibilityLabel={title} aria-selected={id === at}
          style={[{ minHeight: 48, borderRadius: 24, justifyContent: 'center' }, wide ? { paddingHorizontal: 18 } : { flex: 1, alignItems: 'center' }, id === at && { backgroundColor: C.act }]}
          onPress={() => id !== at && router.replace(`/${id}` as Href)}>
          <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: wide ? 17 : 15, color: id === at ? C.actInk : C.mut }}>{title}</Text>
        </Pressable>))}
    </View>
  );
}
