import { t } from './texts';

/** Dükkanın saat diliminde bugün, YYYY-AA-GG */
export const todayIn = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const dayLabel = (day: string) =>
  new Intl.DateTimeFormat(t.locale, { timeZone: 'UTC', day: 'numeric', month: 'long', weekday: 'long' }).format(new Date(`${day}T12:00:00Z`));
export const timeIn = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat(t.locale, { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const quarterHours = Array.from({ length: 96 }, (_, i) =>
  `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
/** Cmt, Pzt gibi kısa gün adı */
export const dayShort = (day: string) => new Intl.DateTimeFormat(t.locale, { timeZone: 'UTC', weekday: 'short' }).format(new Date(`${day}T12:00:00Z`));
