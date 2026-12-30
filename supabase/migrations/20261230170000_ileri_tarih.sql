-- Müşteri 60 gün sonrasına kadar randevu alabilir; dükkan sahibi 7 ile 180 gün arasında değiştirebilir.
alter table public.shops alter column max_days_ahead set default 60;
update public.shops set max_days_ahead = 60 where max_days_ahead = 30;
