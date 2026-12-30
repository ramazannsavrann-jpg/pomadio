export type Kind = 'men' | 'women' | 'both';
export type Audience = 'men' | 'women';
export type Shop = {
  id: string; owner_id: string; name: string; slug: string; kind: Kind; country: string;
  region: string; district: string; address: string | null; phone: string | null; timezone: string; auto_approve: boolean;
  staff_choice: boolean; active_until: string; inactive_days: number; cancel_minutes: number; max_days_ahead: number;
  setup_step: number; lat: number | null; lng: number | null;
};
export type Staff = {
  id: string; name: string; user_id: string | null; active: boolean;
  all_services: boolean; custom_hours: boolean;
};
export type Service = {
  id: string; code: string | null; custom_name: string | null; audience: Audience;
  minutes: number; price: number | null; active: boolean; sort: number;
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
export type ShopPage = {
  id: string; slug: string; name: string; kind: Kind; region: string; district: string; address: string | null; phone: string | null;
  lat: number | null; lng: number | null; timezone: string; staff_choice: boolean; max_days_ahead: number; score: number | null; votes: number | null;
  staff: { id: string; name: string }[];
  services: { id: string; code: string | null; custom_name: string | null; audience: Audience; minutes: number; price: number | null; staff: string[] }[];
};
export type Listed = {
  id: string; slug: string; name: string; district: string; address: string | null; staff_count: number;
  score: number | null; votes: number | null; price: number | null; times: string[];
};
export type VisitStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled' | 'done' | 'no_show';
export type Visit = {
  id: string; status: VisitStatus; shop_name: string; slug: string; region: string; district: string; address: string | null;
  phone: string | null; timezone: string; staff_name: string; service_code: string | null; service_name: string | null;
  price: number | null; local_day: string; starts: string; minutes: number; respond_by: string | null; cancel_by: string;
  can_cancel: boolean; can_rate: boolean; lat: number | null; lng: number | null;
};
