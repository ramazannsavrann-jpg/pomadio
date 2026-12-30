export type Kind = 'men' | 'women' | 'both';
export type Audience = 'men' | 'women';
export type Shop = {
  id: string; owner_id: string; name: string; slug: string; kind: Kind; country: string;
  region: string; district: string; timezone: string; auto_approve: boolean;
  staff_choice: boolean; active_until: string; inactive_days: number; cancel_minutes: number;
};
export type Staff = {
  id: string; name: string; user_id: string | null; active: boolean;
  all_services: boolean; custom_hours: boolean;
};
export type Service = {
  id: string; code: string | null; custom_name: string | null; audience: Audience;
  minutes: number; active: boolean; sort: number;
};
export type CatalogItem = { code: string; audience: Audience; minutes: number; common: boolean; sort: number };
export type AgendaItem = {
  id: string; status: 'pending' | 'approved' | 'done' | 'no_show'; source: 'app' | 'manual';
  staff_id: string; staff_name: string; customer_name: string; customer_phone: string | null;
  service_code: string | null; service_name: string | null; local_day: string;
  starts: string; ends: string; minutes: number; respond_by: string | null; started: boolean;
};
export type FreeRange = { staff_id: string | null; starts: string; ends: string; minutes: number };
export type Score = { staff_id: string | null; score: number | null; votes: number };
export type Customer = { id: string; name: string; phone: string | null };
export type Away = {
  customer_id: string; name: string; phone: string | null; days_ago: number;
  service_code: string | null; service_name: string | null;
};
