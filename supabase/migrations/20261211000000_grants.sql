-- =============================================================
-- テーブル・ビュー・関数の権限(GRANT)
--   新しい Supabase プロジェクトでは、SQL で作ったテーブルが
--   anon / authenticated に自動で公開されないことがあるため明示する。
--   行ごとの権限はこれまでどおり RLS で制御する。
--   anon(未ログイン)には何も公開しない。
-- =============================================================

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;

grant execute on all functions in schema public to authenticated, service_role;

-- 今後追加するテーブル・関数にも同じ権限を付ける
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema public grant execute on functions to authenticated, service_role;

-- PostgREST にスキーマの変更を反映させる
notify pgrst, 'reload schema';
