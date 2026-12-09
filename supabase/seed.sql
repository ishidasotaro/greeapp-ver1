-- 初期データ: パートとADコマの時間割
insert into public.parts (name, sort_order) values
  ('ソプラノ', 1),
  ('アルト',   2),
  ('テナー',   3),
  ('バス',     4)
on conflict (name) do nothing;

insert into public.ad_slots (slot_no, starts_at, ends_at) values
  (1, '09:00', '09:50'),
  (2, '10:00', '10:50'),
  (3, '11:00', '11:50'),
  (4, '13:00', '13:50'),
  (5, '14:00', '14:50'),
  (6, '15:00', '15:50'),
  (7, '16:00', '16:50')
on conflict (slot_no) do nothing;
