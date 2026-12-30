import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { errorText, t } from './texts';

export const C = {
  ink: '#14213D', soft: '#52607A', bg: '#EEF2F7', card: '#FFFFFF', line: '#DDE4EE', edge: '#8594AD',
  blue: '#1F4FD8', blueSoft: '#E1E9FB', blueInk: '#173CA6', wait: '#FFE3A3', waitInk: '#6B4A00',
  green: '#0B6B4B', red: '#A3281F', redSoft: '#FBE4E1',
};

export function Txt({ style, kind, ...p }: TextProps & { kind?: 'h1' | 'h2' | 'strong' | 'soft' }) {
  return <Text {...p} style={[s.txt, kind && s[kind], style]} />;
}

export function Btn({ title, onPress, tone = 'main', small, busy, disabled, style }: {
  title: string; onPress: () => void; tone?: 'main' | 'plain' | 'dark' | 'danger'; small?: boolean;
  busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" aria-disabled={off} aria-busy={busy} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSmall, s[`${tone}Btn`], (pressed || off) && { opacity: 0.6 }, style]}>
      {busy ? <ActivityIndicator color={tone === 'plain' ? C.ink : '#fff'} />
        : <Text style={[s.btnText, small && { fontSize: 15 }, tone === 'plain' && { color: C.ink }, tone === 'danger' && { color: C.red }]}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({ title, on, onPress, style }: { title: string; on: boolean; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable accessibilityRole="button" aria-selected={on} onPress={onPress}
      style={[s.chip, on && s.chipOn, style]}>
      <Text style={[s.chipText, on && { color: '#fff' }]}>{title}</Text>
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) =>
  <View style={[s.card, style]}>{children}</View>;

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="strong">{label}</Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor={C.soft} {...p} style={s.input as StyleProp<TextStyle>} />
    </View>
  );
}

export function Check({ title, right, on, onPress, last }: { title: string; right?: ReactNode; on: boolean; onPress: () => void; last?: boolean }) {
  return (
    <View style={[s.row, last && { borderBottomWidth: 0 }]}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={title} aria-checked={on} onPress={onPress} style={s.checkHit}>
        <View style={[s.box, on && s.boxOn]}>{on && <Text style={s.tick}>✓</Text>}</View>
        <Txt kind="strong" style={{ flex: 1 }}>{title}</Txt>
      </Pressable>
      {right}
    </View>
  );
}

export function Toggle({ title, on, onChange }: { title: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={title} aria-checked={on} onPress={() => onChange(!on)} style={s.toggle}>
      <Txt kind="strong" style={{ flex: 1 }}>{title}</Txt>
      <View style={[s.track, on && { backgroundColor: C.blue, alignItems: 'flex-end' }]}><View style={s.knob} /></View>
    </Pressable>
  );
}

/** Dokununca liste açan seçim düğmesi */
export function Select({ label, value, options, onChange, searchable, small, placeholder }: {
  label: string; value: string | null; options: string[]; onChange: (v: string) => void;
  searchable?: boolean; small?: boolean; placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const norm = (x: string) => x.toLocaleLowerCase(t.locale);
  const list = q ? options.filter((o) => norm(o).startsWith(norm(q))) : options;
  const at = Math.max(0, list.indexOf(value ?? ''));
  return (
    <>
      <View style={small ? undefined : { gap: 6 }}>
        {!small && <Txt kind="strong">{label}</Txt>}
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ?? ''}`} onPress={() => { setQ(''); setOpen(true); }}
          style={[s.input, small && s.inputSmall, { justifyContent: 'center' }]}>
          <Txt kind="strong" style={!value && { color: C.soft }}>{value ?? placeholder ?? label}</Txt>
        </Pressable>
      </View>
      <Sheet open={open} onClose={() => setOpen(false)} title={label} tall>
        {searchable && <TextInput accessibilityLabel={t.search} placeholder={t.search} placeholderTextColor={C.soft} value={q} onChangeText={setQ} style={s.input as StyleProp<TextStyle>} />}
        <FlatList data={list} keyExtractor={(o) => o} keyboardShouldPersistTaps="handled" style={{ flex: 1 }}
          initialScrollIndex={list.length > 8 ? Math.max(0, at - 2) : 0}
          getItemLayout={(_, i) => ({ length: 52, offset: 52 * i, index: i })}
          ListEmptyComponent={<Txt kind="soft">{t.none}</Txt>}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => { onChange(item); setOpen(false); }} style={[s.option, item === value && { backgroundColor: C.blueSoft }]}>
              <Txt kind="strong">{item}</Txt>
            </Pressable>)} />
      </Sheet>
    </>
  );
}

export function Sheet({ open, onClose, title, children, tall }: { open: boolean; onClose: () => void; title: string; children: ReactNode; tall?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.shade} accessibilityLabel={t.close} onPress={onClose} />
      <View style={[s.sheet, tall && { height: '75%' }, { paddingBottom: insets.bottom + 16 }]}>
        <Txt kind="h2">{title}</Txt>
        {children}
        <Btn tone="plain" title={t.close} onPress={onClose} />
      </View>
    </Modal>
  );
}

export function Screen({ title, sub, children, back, footer, bar }: {
  title: string; sub?: string; children: ReactNode; back?: boolean; footer?: ReactNode; bar?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page, { paddingTop: insets.top + 16 }]}>
        {back && <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={s.back}><Text style={s.backText}>‹ {t.back}</Text></Pressable>}
        <View>
          <Txt kind="h1" accessibilityRole="header">{title}</Txt>
          {sub && <Txt kind="soft">{sub}</Txt>}
        </View>
        {children}
      </ScrollView>
      {footer && <View style={[s.footer, { paddingBottom: (bar ? 0 : insets.bottom) + 12 }]}>{footer}</View>}
      {bar}
    </KeyboardAvoidingView>
  );
}

export const Loading = () => <View style={s.center}><ActivityIndicator size="large" color={C.blue} /></View>;

export const ErrorBox = ({ text, onRetry }: { text: string | null; onRetry?: () => void }) => text ? (
  <View accessibilityRole="alert" style={s.error}>
    <Txt style={{ color: C.red, fontWeight: '700', flex: 1 }}>{text}</Txt>
    {onRetry && <Btn small tone="plain" title={t.retry} onPress={onRetry} />}
  </View>) : null;

/** Kaydetme gibi işler: aynı anda iki kez basılmaz, hata sade metne çevrilir. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try { await fn(); return true; }
    catch (e) { setError(errorText(e)); return false; }
    finally { setBusy(false); }
  }, []);
  return { busy, error, act, setError };
}

const s = StyleSheet.create({
  txt: { color: C.ink, fontSize: 16, lineHeight: 22 },
  h1: { fontSize: 26, lineHeight: 32, fontWeight: '800' },
  h2: { fontSize: 19, lineHeight: 25, fontWeight: '800' },
  strong: { fontWeight: '700' },
  soft: { color: C.soft, fontSize: 15 },
  btn: { minHeight: 54, borderRadius: 14, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 46, borderRadius: 12, paddingHorizontal: 14 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center' },
  mainBtn: { backgroundColor: C.blue }, darkBtn: { backgroundColor: C.ink },
  plainBtn: { backgroundColor: C.card, borderWidth: 1, borderColor: C.edge },
  dangerBtn: { backgroundColor: C.card, borderWidth: 1, borderColor: C.red },
  chip: { minHeight: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.blue, borderColor: C.blue },
  chipText: { color: C.ink, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 10 },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, paddingHorizontal: 14, fontSize: 16, fontWeight: '700', color: C.ink },
  inputSmall: { minHeight: 46, paddingHorizontal: 12, alignItems: 'center' },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  checkHit: { flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 },
  box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.blue, borderColor: C.blue },
  tick: { color: '#fff', fontWeight: '800', fontSize: 16, lineHeight: 20 },
  toggle: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { width: 52, height: 30, borderRadius: 15, backgroundColor: C.edge, padding: 3, alignItems: 'flex-start' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
  option: { height: 52, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,33,61,0.55)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 560, width: '100%', alignSelf: 'center', marginHorizontal: 'auto', backgroundColor: C.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 12 },
  page: { padding: 20, paddingBottom: 28, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.blueSoft, borderWidth: 1, borderColor: C.blue },
  backText: { color: C.blueInk, fontWeight: '800', fontSize: 16 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  error: { backgroundColor: C.redSoft, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
