import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { router } from 'expo-router';
import { errorText, t } from './texts';
import { font, useC, useWide } from './theme';

const paths = {
  search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.8 15.8L21 21', down: 'M6 9l6 6 6-6', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7',
  pin: 'M12 21c4.5-4.8 7-8.2 7-11.3A7 7 0 0 0 5 9.7C5 12.8 7.5 16.2 12 21zM12 12a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z', list: 'M5 6h14v14H5zM5 11h14M9 3v4M15 3v4',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12.5l4.5 4.5L19 7',
  phone: 'M6 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.7 2 2 0 0 1 6 3.5z',
};
const starPath = 'M12 2.8c.5 0 .95.28 1.17.730l2.3 4.7 5.15.760c1.06.150 1.48 1.46.710 2.2l-3.73 3.66.880 5.15c.180 1.05-.920 1.86-1.87 1.36L12 18.93l-4.61 2.43c-.95.5-2.05-.31-1.87-1.36l.880-5.15-3.73-3.66c-.77-.74-.35-2.05.71-2.2l5.15-.76 2.3-4.7c.22-.45.67-.73 1.17-.73z';
export type IconName = keyof typeof paths;
export function Icon({ name, size = 22, color, w = 2.2 }: { name: IconName; size?: number; color?: string; w?: number }) {
  const C = useC();
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none"><Path d={paths[name]} stroke={color ?? C.ink} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
export function Star({ size = 18, on = true }: { size?: number; on?: boolean }) {
  const C = useC();
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={starPath} fill={on ? C.star : C.off} /></Svg>;
}

export function Txt({ style, kind, ...p }: TextProps & { kind?: 'h1' | 'h2' | 'strong' | 'soft' }) {
  const C = useC();
  return <Text {...p} style={[s.txt, { color: kind === 'soft' ? C.mut : C.ink }, kind && kind !== 'soft' && s[kind], style]} />;
}

export function Btn({ title, detail, onPress, tone = 'main', small, busy, disabled, style }: {
  title: string; detail?: string; onPress: () => void; tone?: 'main' | 'plain' | 'line' | 'danger'; small?: boolean;
  busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const C = useC();
  const off = disabled || busy;
  const color = disabled && !busy ? C.mut : tone === 'main' ? C.actInk : tone === 'danger' ? C.bad : C.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} aria-disabled={off} aria-busy={busy} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: tone === 'main' ? C.act : tone === 'line' ? 'transparent' : C.soft },
        tone === 'line' && { borderWidth: 2, borderColor: C.ink }, detail && !busy ? { justifyContent: 'space-between', paddingHorizontal: 22 } : null, disabled && !busy && { backgroundColor: C.soft }, (pressed || busy) && { opacity: 0.55 }, style]}>
      {busy ? <ActivityIndicator color={color} /> : <>
        <Text style={[s.btnText, small && { fontSize: 16 }, { color }, detail ? { flexShrink: 0 } : null]}>{title}</Text>
        {detail && <Text numberOfLines={1} style={{ color, fontSize: 16, fontFamily: font.regular, flexShrink: 1 }}>{detail}</Text>}
      </>}
    </Pressable>
  );
}

export function Round({ icon, label, onPress, main, size = 46 }: { icon: IconName; label: string; onPress: () => void; main?: boolean; size?: number }) {
  const C = useC();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: main ? C.act : C.soft, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} color={main ? C.actInk : C.ink} />
    </Pressable>
  );
}

export function Chip({ title, label, on, onPress, big, style }: { title: string; label?: string; on: boolean; onPress: () => void; big?: boolean; style?: StyleProp<ViewStyle> }) {
  const C = useC();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} aria-selected={on} onPress={onPress}
      style={[s.chip, big && s.chipBig, { backgroundColor: on ? C.act : C.soft }, style]}>
      <Text style={[s.chipText, big && { fontSize: 20 }, { color: on ? C.actInk : C.ink }]}>{title}</Text>
    </Pressable>
  );
}

/** Yan yana seçenek: Hepsi / Gelmeyenler gibi */
export function Segment<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const C = useC();
  return (
    <View style={[s.segment, { backgroundColor: C.soft }]}>
      {options.map(([id, title]) => (
        <Pressable key={id} accessibilityRole="button" accessibilityLabel={title} aria-selected={id === value} onPress={() => onChange(id)}
          style={[s.segmentItem, id === value && { backgroundColor: C.act }]}>
          <Text style={[s.chipText, { color: id === value ? C.actInk : C.mut }]}>{title}</Text>
        </Pressable>))}
    </View>
  );
}

/** Çalışanın baş harfi */
export function Tin({ name, i, size = 60, on }: { name: string; i: number; size?: number; on?: boolean }) {
  const C = useC();
  return (
    <View style={{ borderWidth: 3, borderColor: on ? C.act : 'transparent', borderRadius: size, padding: 3 }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.tins[i % C.tins.length], alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: font.bold, fontSize: size * 0.42, color: '#33211B' }}>{[...name.trim()][0]?.toLocaleUpperCase(t.locale)}</Text>
      </View>
    </View>
  );
}
export function TinPick({ people, value, onPick, any }: { people: { id: string; name: string }[]; value?: string; onPick: (id: string) => void; any?: boolean }) {
  const C = useC();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
      {people.map((p, i) => (
        <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.name} aria-selected={p.id === value} onPress={() => onPick(p.id)} style={{ alignItems: 'center', minWidth: 78, gap: 4 }}>
          <Tin name={p.name} i={i} on={p.id === value} />
          <Txt numberOfLines={1} kind={p.id === value ? 'strong' : undefined} style={{ maxWidth: 96 }}>{p.name}</Txt>
        </Pressable>))}
      {any && (
        <Pressable accessibilityRole="button" accessibilityLabel={t.anyone} aria-selected={value === 'any'} onPress={() => onPick('any')} style={{ alignItems: 'center', minWidth: 78, gap: 4 }}>
          <View style={{ borderWidth: 3, borderColor: value === 'any' ? C.act : 'transparent', borderRadius: 40, padding: 3 }}>
            <View style={{ width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderStyle: 'dashed', borderColor: C.mut }} />
          </View>
          <Txt kind={value === 'any' ? 'strong' : undefined}>{t.anyone}</Txt>
        </Pressable>)}
    </ScrollView>
  );
}

/** 10 değerlendirmeden önce ortalama gelmez, sunucu boş verir */
export function Points({ s, big }: { s?: { score: number | null; votes: number | null }; big?: boolean }) {
  if (!s?.score) return <Txt kind="soft">{t.fewVotes}</Txt>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: big ? 8 : 4 }}>
      <Star size={big ? 30 : 17} />
      <Txt kind="strong" style={big && { fontSize: 32, lineHeight: 40 }}>{Number(s.score).toLocaleString(t.locale, { minimumFractionDigits: 1 })}</Txt>
      <Txt kind="soft">({s.votes})</Txt>
    </View>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) =>
  <View style={[s.card, { backgroundColor: useC().soft }, style]}>{children}</View>;

/** Altı çizgili liste satırı */
export function Row({ children, onPress, label, last }: { children: ReactNode; onPress?: () => void; label?: string; last?: boolean }) {
  const C = useC();
  const look = [s.row, { borderBottomColor: C.line }, last && { borderBottomWidth: 0 }];
  // Basılmayan satır düz kutudur: pasif düğme olsaydı içindeki düğmeler de pasif okunurdu
  if (!onPress) return <View style={look}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [look, pressed && { opacity: 0.6 }]}>
      {children}
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  const C = useC();
  return (
    <View style={[s.field, { backgroundColor: C.soft }]}>
      <Text style={[s.label, { color: C.mut }]}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={C.mut} selectionColor={C.act} {...p} style={[s.input, { color: C.ink }]} />
    </View>
  );
}

export function Check({ title, right, on, onPress, last }: { title: string; right?: ReactNode; on: boolean; onPress: () => void; last?: boolean }) {
  const C = useC();
  return (
    <View style={[s.row, { paddingVertical: 0, borderBottomColor: C.line }, last && { borderBottomWidth: 0 }]}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={title} aria-checked={on} onPress={onPress} style={s.checkHit}>
        <View style={[s.box, on ? { backgroundColor: C.act } : { borderWidth: 2, borderColor: C.mut }]}>{on && <Icon name="check" size={20} w={3} color={C.actInk} />}</View>
        <Txt kind={on ? 'strong' : 'soft'} style={{ flex: 1, fontSize: 18, lineHeight: 24 }}>{title}</Txt>
      </Pressable>
      {right}
    </View>
  );
}

export function Toggle({ title, sub, on, onChange, line }: { title: string; sub?: string; line?: boolean; on: boolean; onChange: (v: boolean) => void }) {
  const C = useC();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={title} aria-checked={on} onPress={() => onChange(!on)}
      style={[s.toggle, line && { minHeight: 76, borderBottomWidth: 1.5, borderBottomColor: C.line }]}>
      <View style={{ flex: 1 }}>
        <Txt kind="strong" style={sub ? { fontSize: 18, lineHeight: 24 } : undefined}>{title}</Txt>
        {sub && <Txt kind="soft">{sub}</Txt>}
      </View>
      <View style={[s.track, { backgroundColor: on ? C.act : C.off }, on && { alignItems: 'flex-end' }]}><View style={[s.knob, { backgroundColor: on ? C.actInk : C.bg }]} /></View>
    </Pressable>
  );
}

/** Dokununca liste açan seçim düğmesi */
export function Select({ label, value, options, onChange, searchable, small, slim, placeholder }: {
  label: string; value: string | null; options: string[]; onChange: (v: string) => void;
  searchable?: boolean; small?: boolean; slim?: boolean; placeholder?: string;
}) {
  const C = useC();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const norm = (x: string) => x.toLocaleLowerCase(t.locale);
  const list = q ? options.filter((o) => norm(o).startsWith(norm(q))) : options;
  const at = Math.max(0, list.indexOf(value ?? ''));
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ?? ''}`} onPress={() => { setQ(''); setOpen(true); }}
        style={small ? [s.chip, { backgroundColor: C.soft }] : [s.field, { backgroundColor: C.soft, flexDirection: 'row', alignItems: 'center' }, slim && { minHeight: 54 }]}>
        {small ? <Txt kind="strong">{value}</Txt> : <>
          <View style={{ flex: 1 }}>
            {!slim && <Text style={[s.label, { color: C.mut }]}>{label}</Text>}
            <Txt kind={value ? 'strong' : 'soft'} style={{ fontSize: 18 }}>{value ?? placeholder ?? t.choose}</Txt>
          </View>
          <Icon name="down" color={C.mut} size={20} />
        </>}
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={label} tall>
        {searchable && <Field label={t.search} value={q} onChangeText={setQ} />}
        <FlatList data={list} keyExtractor={(o) => o} keyboardShouldPersistTaps="handled" style={{ flex: 1 }}
          initialScrollIndex={list.length > 8 ? Math.max(0, at - 2) : 0}
          getItemLayout={(_, i) => ({ length: 54, offset: 54 * i, index: i })}
          ListEmptyComponent={<Txt kind="soft">{t.none}</Txt>}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => { onChange(item); setOpen(false); }} style={[s.option, item === value && { backgroundColor: C.act }]}>
              <Txt kind="strong" style={[{ fontSize: 18 }, item === value && { color: C.actInk }]}>{item}</Txt>
            </Pressable>)} />
      </Sheet>
    </>
  );
}

export function Sheet({ open, onClose, title, children, tall }: { open: boolean; onClose: () => void; title: string; children: ReactNode; tall?: boolean }) {
  const C = useC();
  const wide = useWide();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: wide ? 'center' : 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: C.shade }]} accessibilityLabel={t.close} onPress={onClose} />
        <View style={[s.sheet, { backgroundColor: C.bg }, tall && { height: '75%' }, wide ? { borderRadius: 34, paddingBottom: 24 } : { paddingBottom: insets.bottom + 18 }]}>
          <Txt kind="h2">{title}</Txt>
          {children}
          <Btn tone="plain" title={t.close} onPress={onClose} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Telefonda menü altta, tablette (geniş ekranda) solda durur. */
/** İlk kurulumda kaçıncı adımda olunduğu */
export const STEPS = 5;
function StepBar({ step }: { step: number }) {
  const C = useC();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t.stepOf(step, STEPS)} style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: STEPS }, (_, i) => <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: i < step ? C.act : C.soft }} />)}
    </View>
  );
}

export function Screen({ title, sub, children, back, step, right, head, top, onTitle, footer, bar, max = 640 }: {
  title: string; sub?: string; children: ReactNode; back?: boolean; step?: number; right?: ReactNode; head?: ReactNode; top?: ReactNode; onTitle?: () => void;
  footer?: ReactNode; bar?: ReactNode; max?: number;
}) {
  const C = useC();
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const width = { width: '100%', maxWidth: max, alignSelf: 'center' } as const;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg, flexDirection: wide ? 'row' : 'column' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {wide && bar}
      <View style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page, width, { paddingTop: insets.top + (wide ? 28 : 18) }]}>
          {(back || step) && <View style={step ? { flexDirection: 'row', alignItems: 'center', gap: 18 } : { alignSelf: 'flex-start' }}><Round icon="back" label={t.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />{step && <StepBar step={step} />}</View>}
          {top}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 }}>
            {head}
            <Pressable disabled={!onTitle} onPress={onTitle} accessibilityRole={onTitle ? 'button' : undefined} accessibilityLabel={onTitle ? t.pickDate : undefined} style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Txt kind="h1" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Txt>
                {onTitle && <Icon name="down" />}
              </View>
              {sub && <Txt kind="soft">{sub}</Txt>}
            </Pressable>
            {right}
          </View>
          {children}
        </ScrollView>
        {footer && <View style={[s.footer, width, { paddingBottom: (bar && !wide ? 0 : insets.bottom) + 14 }]}>{footer}</View>}
      </View>
      {!wide && bar}
    </KeyboardAvoidingView>
  );
}

export function Loading() {
  const C = useC();
  return <View style={[s.center, { backgroundColor: C.bg }]}><ActivityIndicator size="large" color={C.act} /></View>;
}

export function ErrorBox({ text, onRetry }: { text: string | null; onRetry?: () => void }) {
  const C = useC();
  return text ? (
    <View accessibilityRole="alert" style={[s.error, { borderColor: C.bad }]}>
      <Txt kind="strong" style={{ color: C.bad, flex: 1 }}>{text}</Txt>
      {onRetry && <Btn small tone="plain" title={t.retry} onPress={onRetry} />}
    </View>) : null;
}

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
  txt: { fontSize: 16, lineHeight: 22, fontFamily: font.regular },
  h1: { fontSize: 31, lineHeight: 38, fontFamily: font.bold, letterSpacing: -0.8 },
  h2: { fontSize: 21, lineHeight: 28, fontFamily: font.bold, letterSpacing: -0.3 },
  strong: { fontFamily: font.bold },
  btn: { minHeight: 62, borderRadius: 31, paddingHorizontal: 26, gap: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 46, borderRadius: 23, paddingHorizontal: 18 },
  btnText: { fontSize: 18, fontFamily: font.bold, textAlign: 'center' },
  chip: { minHeight: 46, paddingHorizontal: 17, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  chipBig: { minHeight: 54, borderRadius: 27 },
  chipText: { fontSize: 16, fontFamily: font.bold, textAlign: 'center' },
  segment: { flexDirection: 'row', borderRadius: 26, padding: 3 },
  segmentItem: { flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 28, padding: 20, gap: 10 },
  field: { minHeight: 70, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 9, justifyContent: 'center' },
  label: { fontSize: 15, lineHeight: 20, fontFamily: font.regular },
  input: { fontSize: 18, fontFamily: font.bold, padding: 0, minHeight: 28, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } as object : null) },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1.5, paddingVertical: 10 },
  checkHit: { flex: 1, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 14 },
  box: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  toggle: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { width: 54, height: 32, borderRadius: 16, padding: 4, alignItems: 'flex-start' },
  knob: { width: 24, height: 24, borderRadius: 12 },
  option: { height: 54, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 27 },
  sheet: { maxWidth: 560, width: '100%', alignSelf: 'center', borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 22, gap: 12 },
  page: { padding: 20, paddingBottom: 28, gap: 14 },
  footer: { paddingHorizontal: 20, paddingTop: 10, gap: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { borderWidth: 2, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
