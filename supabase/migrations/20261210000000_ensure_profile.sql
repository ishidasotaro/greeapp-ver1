-- =============================================================
-- profiles が無い Auth ユーザーへの対応
--   マイグレーション適用前に Auth に作られたユーザーには、
--   handle_new_user トリガーが働かず profiles 行が無い。
-- =============================================================

-- 1. 既存ユーザーの profiles / member_contacts を補う
insert into public.profiles (id, name, name_kana, joined_on)
select u.id,
       coalesce(u.raw_user_meta_data ->> 'name', ''),
       coalesce(u.raw_user_meta_data ->> 'name_kana', ''),
       current_date
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

insert into public.member_contacts (profile_id, email)
select u.id, u.email
from auth.users u
where not exists (select 1 from public.member_contacts c where c.profile_id = u.id);

-- 2. ログイン中ユーザーの profiles が無ければ作る(役割は常に member)
create or replace function public.ensure_my_profile()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  u auth.users;
begin
  if auth.uid() is null then
    return;
  end if;
  select * into u from auth.users where id = auth.uid();
  if not found then
    return;
  end if;
  insert into public.profiles (id, name, name_kana, joined_on)
  values (u.id,
          coalesce(u.raw_user_meta_data ->> 'name', ''),
          coalesce(u.raw_user_meta_data ->> 'name_kana', ''),
          current_date)
  on conflict (id) do nothing;
  insert into public.member_contacts (profile_id, email)
  values (u.id, u.email)
  on conflict (profile_id) do nothing;
end $$;

revoke all on function public.ensure_my_profile() from public, anon;
grant execute on function public.ensure_my_profile() to authenticated;
