import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { addDays, dayLabel } from './day';
import { t } from './texts';
import { useC } from './theme';
import { Icon, Round, Sheet, Txt } from './ui';

const monthOf = (day: string) => day.slice(0, 7);
const move = (month: string, n: number) => {
  const d = new Date(`${month}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};
const title = (month: string) => new Intl.DateTimeFormat(t.locale, { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${month}-15T12:00:00Z`));

/** Takvimden gün seçme. min ve max verilirse dışındaki günler kapalıdır. */
export function Calendar({ open, onClose, value, onChange, min, max }: {
  open: boolean; onClose: () => void; value: string; onChange: (day: string) => void; min?: string; max?: string;
}) {
  return <Sheet open={open} onClose={onClose} title={t.pickDate}>{open && <Month {...{ value, min, max }} onChange={(d) => { onChange(d); onClose(); }} />}</Sheet>;
}

function Month({ value, onChange, min, max }: { value: string; onChange: (day: string) => void; min?: string; max?: string }) {
  const C = useC();
  const [month, setMonth] = useState(monthOf(value));
  const first = `${month}-01`;
  const lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7; // hafta pazartesi başlar
  const days = Array.from({ length: 31 }, (_, i) => addDays(first, i)).filter((d) => monthOf(d) === month);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...days];
  const can = (n: number) => { const m = move(month, n); return (!min || m >= monthOf(min)) && (!max || m <= monthOf(max)); };
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ opacity: can(-1) ? 1 : 0.3 }}><Round icon="back" label={t.prevMonth} onPress={() => can(-1) && setMonth(move(month, -1))} /></View>
        <Txt kind="strong" style={{ flex: 1, textAlign: 'center', fontSize: 19 }}>{title(month)}</Txt>
        <View style={{ opacity: can(1) ? 1 : 0.3 }}><Round icon="next" label={t.nextMonth} onPress={() => can(1) && setMonth(move(month, 1))} /></View>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {Array.from({ length: 7 }, (_, i) => (
          <Txt key={i} kind="soft" style={{ width: `${100 / 7}%`, textAlign: 'center', fontSize: 14 }}>
            {new Intl.DateTimeFormat(t.locale, { timeZone: 'UTC', weekday: 'short' }).format(new Date(Date.UTC(2024, 0, 1 + i, 12)))}
          </Txt>))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', minHeight: 6 * 48 }}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 48 }} />;
          const off = (!!min && d < min) || (!!max && d > max), on = d === value;
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityLabel={dayLabel(d)} aria-selected={on} aria-disabled={off} disabled={off} onPress={() => onChange(d)}
              style={{ width: `${100 / 7}%`, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: on ? C.act : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Txt kind={off ? undefined : 'strong'} style={{ fontSize: 17, color: on ? C.actInk : C.ink, opacity: off ? 0.35 : 1 }}>{Number(d.slice(8))}</Txt>
              </View>
            </Pressable>);
        })}
      </View>
    </View>
  );
}

/** Seçili günü gösterir, dokununca takvim açılır */
export function DateField({ value, onChange, min, max, today }: { value: string; onChange: (day: string) => void; min?: string; max?: string; today: string }) {
  const C = useC();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.pickDate}: ${dayLabel(value)}`} onPress={() => setOpen(true)}
        style={{ minHeight: 62, borderRadius: 28, paddingHorizontal: 20, backgroundColor: C.soft, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Icon name="list" color={C.star} />
        <Txt kind="strong" style={{ flex: 1, fontSize: 18 }}>{value === today ? `${t.today}, ` : ''}{dayLabel(value)}</Txt>
        <Icon name="down" color={C.mut} size={20} />
      </Pressable>
      <Calendar open={open} onClose={() => setOpen(false)} {...{ value, onChange, min, max }} />
    </>
  );
}
