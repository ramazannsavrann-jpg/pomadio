// Bildirim metni ve Expo'ya gidecek biçim. Uygulamanın kendi metinlerini kullanır, ikinci bir liste tutulmaz.
import { serviceName, tr, type Texts } from '../../../apps/mobile/src/lib/texts.ts';

const langs: Record<string, Texts> = { tr }; // diğer diller 7. aşamada eklenince buraya da eklenir

export type Kind = 'request' | 'booking' | 'expiring' | 'left' | 'approved' | 'rejected' | 'expired' | 'cancelled' | 'reminder';
export type Queued = {
  id: number; token: string; lang: string; kind: Kind; appointment_id: string; shop_name: string; address: string | null;
  staff_name: string; customer_name: string; service_code: string | null; service_name: string | null;
  local_day: string; today: string; starts: string; answer_until: string | null; seconds_left: number; remind_minutes: number;
};
export type Message = {
  to: string; title: string; body: string; sound: 'default'; priority: 'high'; ttl: number; channelId: string;
  categoryId?: string; data: { kind: Kind; id: string; day: string };
};

const dayAfter = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 86400e3).toISOString().slice(0, 10);

export function message(q: Queued): Message {
  const t = langs[q.lang] ?? tr, p = t.push;
  const what = serviceName({ code: q.service_code, custom_name: q.service_name }).toLocaleLowerCase(t.locale);
  const day = q.local_day === q.today ? t.today : q.local_day === dayAfter(q.today) ? t.tomorrow
    : new Intl.DateTimeFormat(t.locale, { timeZone: 'UTC', day: 'numeric', month: 'long', weekday: 'long' }).format(new Date(`${q.local_day}T12:00:00Z`));
  const when = `${day} ${q.starts}`;
  const [title, body] = ({
    request: () => [p.request, `${q.customer_name}, ${what}\n${when}, ${q.staff_name}\n${p.answerBefore(q.answer_until!)}`],
    booking: () => [p.booking, `${q.customer_name}, ${what}\n${when}, ${q.staff_name}`],
    expiring: () => [p.expiring(Math.max(1, Math.ceil(q.seconds_left / 60))), `${q.customer_name}, ${when}`],
    left: () => [p.left, `${q.customer_name}, ${when}, ${q.staff_name}. ${p.freeAgain}`],
    approved: () => [t.visitState.approved(q.shop_name), `${when}, ${p.withStaff(q.staff_name, what)}`],
    rejected: () => [p.rejected, `${q.shop_name}, ${when}. ${p.pickOther}`],
    expired: () => [p.expired, `${q.shop_name}, ${when}. ${p.pickOther}`],
    cancelled: () => [p.cancelled, `${q.shop_name}, ${when}. ${p.pickOther}`],
    reminder: () => [p.reminder(q.remind_minutes), [`${q.shop_name}, ${q.starts}, ${q.staff_name}`, q.address].filter(Boolean).join('\n')],
  } satisfies Record<Kind, () => string[]>)[q.kind]();
  const asks = q.kind === 'request' || q.kind === 'expiring';
  return {
    to: q.token, title, body, sound: 'default', priority: 'high',
    ttl: asks || q.kind === 'reminder' ? Math.max(60, q.seconds_left) : 86400, // vakti geçmiş haber telefona düşmez
    channelId: asks ? 'requests' : 'default',
    ...(asks ? { categoryId: 'request' } : q.kind === 'reminder' ? { categoryId: 'reminder' } : null),
    data: { kind: q.kind, id: q.appointment_id, day: q.local_day },
  };
}

type Ticket = { status: 'ok' | 'error'; details?: { error?: string } };
/** Sıradakileri alır, gönderir, sonucu yazar. claim ve done veritabanına, post Expo'ya bağlanır. */
export async function deliver({ claim, done, post }: {
  claim: () => Promise<Queued[]>; done: (sent: number[], gone: number[]) => Promise<void>; post: (m: Message[]) => Promise<Ticket[]>;
}) {
  let total = 0;
  for (let round = 0; round < 10; round++) {
    const rows = await claim();
    if (!rows.length) break;
    const tickets = await post(rows.map(message));
    const is = (f: (x: Ticket | undefined) => boolean) => rows.filter((_, i) => f(tickets[i])).map((r) => r.id);
    const sent = is((x) => x?.status === 'ok');
    await done(sent, is((x) => x?.details?.error === 'DeviceNotRegistered'));
    total += sent.length;
    if (rows.length < 100) break;
  }
  return total;
}
