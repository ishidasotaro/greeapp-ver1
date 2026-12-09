-- =============================================================
-- 合唱団管理アプリ 初期スキーマ
--   * 基盤 / 日程・出欠(フェーズ1) / AD管理(フェーズ2)
--   * 楽譜・音源(3) / お知らせ(4) / 会費(5)
--   * 権限はすべて RLS で制御する
-- =============================================================

-- -------------------------------------------------------------
-- 列挙型
-- -------------------------------------------------------------
create type public.member_role as enum ('member', 'part_leader', 'admin');
create type public.member_status as enum ('active', 'on_leave', 'left');           -- 在籍 / 休団 / 退団
create type public.event_type as enum ('practice', 'concert', 'other');            -- 練習 / 本番 / その他
create type public.attendance_status as enum ('present', 'absent', 'undecided', 'late', 'early_leave'); -- 出席 / 欠席 / 未定 / 遅刻 / 早退
create type public.notification_channel as enum ('push', 'line');
create type public.notification_status as enum ('pending', 'sent', 'failed', 'cancelled');

-- -------------------------------------------------------------
-- 2.1 基盤
-- -------------------------------------------------------------
create table public.parts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  sort_order  int  not null default 0
);

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text not null default '',
  name_kana  text not null default '',
  part_id    uuid references public.parts (id) on delete set null,
  role       public.member_role   not null default 'member',
  status     public.member_status not null default 'active',
  joined_on  date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_part_id_idx on public.profiles (part_id);

create table public.member_contacts (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  email      text,
  phone      text,
  updated_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  endpoint    text not null unique,
  keys        jsonb not null,               -- { p256dh, auth }
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index push_subscriptions_profile_idx on public.push_subscriptions (profile_id);

create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  channel       public.notification_channel not null default 'push',
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  type          text not null,              -- 'event_created' / 'rsvp_reminder' など
  title         text not null,
  body          text not null default '',
  url           text,
  scheduled_at  timestamptz not null default now(),
  sent_at       timestamptz,
  status        public.notification_status not null default 'pending',
  created_at    timestamptz not null default now()
);
create index notifications_queue_idx on public.notifications (status, scheduled_at);
create index notifications_profile_idx on public.notifications (profile_id);

-- -------------------------------------------------------------
-- 2.2 日程・出欠(フェーズ1)
-- -------------------------------------------------------------
create table public.events (
  id              uuid primary key default gen_random_uuid(),
  type            public.event_type not null default 'practice',
  title           text not null,
  starts_at       timestamptz not null,
  ends_at         timestamptz,
  location        text,
  note            text,
  rsvp_deadline   timestamptz,
  target_part_id  uuid references public.parts (id) on delete set null,  -- null = 全体向け
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint events_time_chk check (ends_at is null or ends_at >= starts_at)
);
create index events_starts_at_idx on public.events (starts_at);

create table public.attendances (
  event_id      uuid not null references public.events (id) on delete cascade,
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  status        public.attendance_status not null,
  note          text,
  responded_at  timestamptz not null default now(),
  updated_by    uuid references public.profiles (id) on delete set null,
  primary key (event_id, profile_id)
);
create index attendances_profile_idx on public.attendances (profile_id);

-- -------------------------------------------------------------
-- 2.3 AD管理(フェーズ2)
-- -------------------------------------------------------------
create table public.concerts (
  id       uuid primary key default gen_random_uuid(),
  name     text not null,
  held_on  date,
  created_at timestamptz not null default now()
);

-- 曲は演奏会ごとに別行として登録する(再演曲でも合格は引き継がない)
create table public.songs (
  id          uuid primary key default gen_random_uuid(),
  concert_id  uuid not null references public.concerts (id) on delete cascade,
  title       text not null,
  sort_order  int  not null default 0
);
create index songs_concert_idx on public.songs (concert_id);

create table public.ad_slots (
  slot_no    int primary key check (slot_no between 1 and 20),
  starts_at  time not null,
  ends_at    time not null
);

create table public.ad_sessions (
  id                    uuid primary key default gen_random_uuid(),
  concert_id            uuid not null references public.concerts (id) on delete cascade,
  part_id               uuid not null references public.parts (id) on delete cascade,
  held_on               date not null,
  first_slot            int  not null references public.ad_slots (slot_no),
  last_slot             int  not null references public.ad_slots (slot_no),
  max_slots_per_person  int  not null default 1 check (max_slots_per_person >= 1),
  note                  text,
  created_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  constraint ad_sessions_slot_chk check (first_slot <= last_slot)
);
create index ad_sessions_concert_idx on public.ad_sessions (concert_id, held_on);

create table public.ad_session_songs (
  ad_session_id  uuid not null references public.ad_sessions (id) on delete cascade,
  song_id        uuid not null references public.songs (id) on delete cascade,
  primary key (ad_session_id, song_id)
);

create table public.ad_reservations (
  id             uuid primary key default gen_random_uuid(),
  ad_session_id  uuid not null references public.ad_sessions (id) on delete cascade,
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  slot_no        int  not null references public.ad_slots (slot_no),
  song_id        uuid not null references public.songs (id) on delete cascade,
  created_at     timestamptz not null default now(),
  unique (ad_session_id, profile_id, slot_no)
);
create index ad_reservations_session_slot_idx on public.ad_reservations (ad_session_id, slot_no, song_id);

create table public.ad_results (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  song_id     uuid not null references public.songs (id) on delete cascade,
  passed_at   timestamptz not null default now(),
  passed_by   uuid references public.profiles (id) on delete set null,
  unique (profile_id, song_id)
);

-- -------------------------------------------------------------
-- 2.4 以降のフェーズ
-- -------------------------------------------------------------
create table public.scores (
  id           uuid primary key default gen_random_uuid(),
  song_id      uuid not null references public.songs (id) on delete cascade,
  title        text not null,
  file_path    text not null,               -- Storage バケット 'scores' 内のパス
  uploaded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);

create table public.media_links (
  id         uuid primary key default gen_random_uuid(),
  song_id    uuid not null references public.songs (id) on delete cascade,
  title      text not null,
  url        text not null,
  added_by   uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.announcements (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  body            text not null default '',
  target_part_id  uuid references public.parts (id) on delete set null,
  published_at    timestamptz,               -- null = 下書き
  author_id       uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now()
);

create table public.fee_periods (
  id      uuid primary key default gen_random_uuid(),
  name    text not null,
  amount  int  not null check (amount >= 0),
  due_on  date
);

create table public.fee_payments (
  fee_period_id  uuid not null references public.fee_periods (id) on delete cascade,
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  paid           boolean not null default false,
  paid_on        date,
  method         text,
  note           text,
  primary key (fee_period_id, profile_id)
);

-- =============================================================
-- 権限判定用ヘルパー(security definer で RLS の再帰を避ける)
-- =============================================================
create or replace function public.my_role()
returns public.member_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.my_part_id()
returns uuid
language sql stable security definer set search_path = public
as $$ select part_id from public.profiles where id = auth.uid() $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false) $$;

create or replace function public.is_part_leader()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce((select role = 'part_leader' from public.profiles where id = auth.uid()), false) $$;

-- 自分がそのパートのパトリか
create or replace function public.is_leader_of_part(p_part_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select role = 'part_leader' and part_id = p_part_id
    from public.profiles where id = auth.uid()
  ), false)
$$;

-- 自分がその団員のパートのパトリか
create or replace function public.is_leader_of_member(p_profile_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.profiles me
    join public.profiles m on m.part_id = me.part_id
    where me.id = auth.uid() and me.role = 'part_leader' and m.id = p_profile_id
  )
$$;

-- 出欠回答の締切前か(締切なしは常に可)
create or replace function public.rsvp_open(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select rsvp_deadline is null or rsvp_deadline > now()
                   from public.events where id = p_event_id), false)
$$;

-- =============================================================
-- トリガー
-- =============================================================
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger member_contacts_touch before update on public.member_contacts
  for each row execute function public.touch_updated_at();
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

-- auth.users 作成時に profiles / member_contacts を作る。
-- メタデータからは氏名のみ受け取り、役割やパートは管理者が後から設定する。
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, name_kana, joined_on)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'name_kana', ''),
    current_date
  );
  insert into public.member_contacts (profile_id, email)
  values (new.id, new.email);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 管理者以外は profiles の 役割・パート・在籍状況・入団日 を変更できない
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- service_role(サーバーの管理処理)や SQL エディタからの更新は許可
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.part_id is distinct from old.part_id
     or new.status is distinct from old.status
     or new.joined_on is distinct from old.joined_on then
    raise exception '役割・パート・在籍状況・入団日は管理者のみ変更できます';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- 出欠の回答時刻と更新者を記録
create or replace function public.stamp_attendance()
returns trigger language plpgsql as $$
begin
  new.responded_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;

create trigger attendances_stamp before insert or update on public.attendances
  for each row execute function public.stamp_attendance();

-- AD予約の整合性チェック(コマ範囲・受験可能曲・1人あたり上限)
create or replace function public.validate_ad_reservation()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  s public.ad_sessions;
  cnt int;
begin
  select * into s from public.ad_sessions where id = new.ad_session_id;
  if new.slot_no < s.first_slot or new.slot_no > s.last_slot then
    raise exception 'このコマは開催範囲外です';
  end if;
  if not exists (
    select 1 from public.ad_session_songs
    where ad_session_id = new.ad_session_id and song_id = new.song_id
  ) then
    raise exception 'この曲はこの開催日では受験できません';
  end if;
  select count(*) into cnt from public.ad_reservations
  where ad_session_id = new.ad_session_id
    and profile_id = new.profile_id
    and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);
  if cnt >= s.max_slots_per_person then
    raise exception '1人あたりの予約上限(% コマ)に達しています', s.max_slots_per_person;
  end if;
  return new;
end $$;

create trigger ad_reservations_validate before insert or update on public.ad_reservations
  for each row execute function public.validate_ad_reservation();

-- 合格の入力者を記録
create or replace function public.stamp_ad_result()
returns trigger language plpgsql as $$
begin
  new.passed_by := coalesce(auth.uid(), new.passed_by);
  return new;
end $$;

create trigger ad_results_stamp before insert on public.ad_results
  for each row execute function public.stamp_ad_result();

-- =============================================================
-- ビュー
-- =============================================================
-- オンステ確定判定: 団員 × 演奏会 ごとに全曲合格しているか
create or replace view public.ad_progress
with (security_invoker = true) as
select
  c.id                              as concert_id,
  p.id                              as profile_id,
  p.part_id                         as part_id,
  count(s.id)                       as song_count,
  count(r.id)                       as passed_count,
  (count(s.id) > 0 and count(s.id) = count(r.id)) as on_stage
from public.concerts c
cross join public.profiles p
left join public.songs s       on s.concert_id = c.id
left join public.ad_results r  on r.song_id = s.id and r.profile_id = p.id
where p.status = 'active'
group by c.id, p.id, p.part_id;

-- 相乗り: 同じ開催日・同じコマ・同じ曲の予約を集計
create or replace view public.ad_slot_groups
with (security_invoker = true) as
select
  ad_session_id,
  slot_no,
  song_id,
  count(*)                  as reservation_count,
  array_agg(profile_id order by created_at) as profile_ids
from public.ad_reservations
group by ad_session_id, slot_no, song_id;

-- =============================================================
-- RLS
-- =============================================================
alter table public.parts              enable row level security;
alter table public.profiles           enable row level security;
alter table public.member_contacts    enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notifications      enable row level security;
alter table public.events             enable row level security;
alter table public.attendances        enable row level security;
alter table public.concerts           enable row level security;
alter table public.songs              enable row level security;
alter table public.ad_slots           enable row level security;
alter table public.ad_sessions        enable row level security;
alter table public.ad_session_songs   enable row level security;
alter table public.ad_reservations    enable row level security;
alter table public.ad_results         enable row level security;
alter table public.scores             enable row level security;
alter table public.media_links        enable row level security;
alter table public.announcements      enable row level security;
alter table public.fee_periods        enable row level security;
alter table public.fee_payments       enable row level security;

-- parts: 全団員閲覧 / 管理者編集
create policy parts_select on public.parts for select to authenticated using (true);
create policy parts_admin  on public.parts for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- profiles: 全団員閲覧 / 本人(一部項目)・管理者編集
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- member_contacts: 本人・管理者
create policy contacts_self on public.member_contacts for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy contacts_admin on public.member_contacts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- push_subscriptions: 本人のみ
create policy push_self on public.push_subscriptions for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- notifications: 本人は閲覧、登録は管理者(送信処理は service_role)
create policy notifications_select on public.notifications for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());
create policy notifications_admin on public.notifications for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- events: 全団員閲覧 / 管理者編集
create policy events_select on public.events for select to authenticated using (true);
create policy events_admin  on public.events for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- attendances: 閲覧は本人・パトリ(自パート)・管理者 / 編集は本人(締切まで)、パトリ・管理者は代理入力可(締切後も)
create policy attendances_select on public.attendances for select to authenticated
  using (profile_id = auth.uid() or public.is_leader_of_member(profile_id) or public.is_admin());
create policy attendances_insert on public.attendances for insert to authenticated
  with check ((profile_id = auth.uid() and public.rsvp_open(event_id))
              or public.is_leader_of_member(profile_id) or public.is_admin());
create policy attendances_update on public.attendances for update to authenticated
  using ((profile_id = auth.uid() and public.rsvp_open(event_id))
         or public.is_leader_of_member(profile_id) or public.is_admin())
  with check ((profile_id = auth.uid() and public.rsvp_open(event_id))
              or public.is_leader_of_member(profile_id) or public.is_admin());
create policy attendances_delete on public.attendances for delete to authenticated
  using ((profile_id = auth.uid() and public.rsvp_open(event_id))
         or public.is_leader_of_member(profile_id) or public.is_admin());

-- concerts: 全団員閲覧 / 管理者編集
create policy concerts_select on public.concerts for select to authenticated using (true);
create policy concerts_admin  on public.concerts for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- songs: 全団員閲覧 / 管理者・パトリ編集(決定事項)
create policy songs_select on public.songs for select to authenticated using (true);
create policy songs_write  on public.songs for all    to authenticated
  using (public.is_admin() or public.is_part_leader())
  with check (public.is_admin() or public.is_part_leader());

-- ad_slots: 全団員閲覧 / 管理者編集
create policy ad_slots_select on public.ad_slots for select to authenticated using (true);
create policy ad_slots_admin  on public.ad_slots for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ad_sessions: 全団員閲覧 / パトリ(自パートのみ)編集。管理者も運用上編集可とする
create policy ad_sessions_select on public.ad_sessions for select to authenticated using (true);
create policy ad_sessions_write  on public.ad_sessions for all    to authenticated
  using (public.is_leader_of_part(part_id) or public.is_admin())
  with check (public.is_leader_of_part(part_id) or public.is_admin());

create policy ad_session_songs_select on public.ad_session_songs for select to authenticated using (true);
create policy ad_session_songs_write  on public.ad_session_songs for all    to authenticated
  using (exists (select 1 from public.ad_sessions s where s.id = ad_session_id
                 and (public.is_leader_of_part(s.part_id) or public.is_admin())))
  with check (exists (select 1 from public.ad_sessions s where s.id = ad_session_id
                 and (public.is_leader_of_part(s.part_id) or public.is_admin())));

-- ad_reservations: 全団員閲覧(相乗り表示) / 本人のみ(自パートの開催日に限る)
create policy ad_reservations_select on public.ad_reservations for select to authenticated using (true);
create policy ad_reservations_insert on public.ad_reservations for insert to authenticated
  with check (
    profile_id = auth.uid()
    and exists (select 1 from public.ad_sessions s where s.id = ad_session_id and s.part_id = public.my_part_id())
  );
create policy ad_reservations_update on public.ad_reservations for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy ad_reservations_delete on public.ad_reservations for delete to authenticated
  using (profile_id = auth.uid());

-- ad_results: 全団員閲覧 / パトリ(自パートの団員のみ)。管理者も訂正可とする
create policy ad_results_select on public.ad_results for select to authenticated using (true);
create policy ad_results_write  on public.ad_results for all    to authenticated
  using (public.is_leader_of_member(profile_id) or public.is_admin())
  with check (public.is_leader_of_member(profile_id) or public.is_admin());

-- scores / media_links: 全団員閲覧 / 管理者・パトリ編集(範囲は未決のため全曲可)
create policy scores_select on public.scores for select to authenticated using (true);
create policy scores_write  on public.scores for all    to authenticated
  using (public.is_admin() or public.is_part_leader())
  with check (public.is_admin() or public.is_part_leader());
create policy media_links_select on public.media_links for select to authenticated using (true);
create policy media_links_write  on public.media_links for all    to authenticated
  using (public.is_admin() or public.is_part_leader())
  with check (public.is_admin() or public.is_part_leader());

-- announcements: 宛先に該当する公開済みのもの / 管理者編集
create policy announcements_select on public.announcements for select to authenticated
  using (
    public.is_admin()
    or (published_at is not null and published_at <= now()
        and (target_part_id is null or target_part_id = public.my_part_id()))
  );
create policy announcements_admin on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- fee_periods: 全団員閲覧 / 管理者編集
create policy fee_periods_select on public.fee_periods for select to authenticated using (true);
create policy fee_periods_admin  on public.fee_periods for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- fee_payments: 本人(自分の分)・管理者閲覧 / 管理者のみ編集
create policy fee_payments_select on public.fee_payments for select to authenticated
  using (profile_id = auth.uid() or public.is_admin());
create policy fee_payments_admin on public.fee_payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =============================================================
-- Storage: 楽譜PDF
-- =============================================================
insert into storage.buckets (id, name, public)
values ('scores', 'scores', false)
on conflict (id) do nothing;

create policy scores_bucket_select on storage.objects for select to authenticated
  using (bucket_id = 'scores');
create policy scores_bucket_write on storage.objects for insert to authenticated
  with check (bucket_id = 'scores' and (public.is_admin() or public.is_part_leader()));
create policy scores_bucket_delete on storage.objects for delete to authenticated
  using (bucket_id = 'scores' and (public.is_admin() or public.is_part_leader()));
