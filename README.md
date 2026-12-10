# 合唱団管理アプリ(greeapp)

合唱団の予定・出欠・AD(オーディション)管理アプリ。
Next.js(App Router)+ Supabase(PostgreSQL / Auth / Storage)で構成し、権限はすべて DB の行レベルセキュリティ(RLS)で制御する。

設計: 「合唱団管理アプリ データモデル・画面設計」ドキュメント

## 実装状況

| 区分 | 内容 | 状態 |
| --- | --- | --- |
| DB | 全フェーズのテーブル・ビュー・RLS・トリガー(`supabase/migrations`) | ✅ |
| 基盤 | ログイン / パスワード再設定 / 招待からのパスワード設定 | ✅ |
| 基盤 | 初回案内(ホーム画面に追加・通知許可)、ホーム、マイページ | ✅ |
| 基盤 | 団員一覧(管理者・パトリ)、団員の招待・編集(管理者) | ✅ |
| 基盤 | プッシュ通知(購読登録・送信キュー・送信ジョブ) | ✅ |
| フェーズ1 | 予定一覧・カレンダー、予定詳細と出欠回答 | ✅ |
| フェーズ1 | 出欠集計(全体・パート別・未回答者)、代理入力 | ✅ |
| フェーズ1 | 予定の登録・編集・削除(管理者)、登録時の通知 | ✅ |
| フェーズ2〜6 | AD / 楽譜・音源 / お知らせ / 会費 / LINE の画面 | DB のみ(画面は未実装) |

## ディレクトリ

```
supabase/
  migrations/   スキーマ・RLS(Supabase に適用する SQL)
  seed.sql      初期データ(パート・ADコマ)
  tests/        ローカル PostgreSQL での RLS テスト
src/
  app/(auth)/   ログイン・パスワード関連
  app/(app)/    ログイン後の画面(ホーム・予定・団員・マイページ・初回案内)
  app/auth/     メールリンクの受け口・ログアウト
  app/api/cron/ 通知送信ジョブ
  lib/          Supabase クライアント、権限判定、表示用ラベル、日時フォーマット
  components/   共通 UI
public/sw.js    プッシュ通知用 Service Worker
```

## セットアップ

### 1. Supabase

1. Supabase でプロジェクトを作成
2. SQL エディタで `supabase/migrations/` の SQL をファイル名順にすべて実行し、最後に `supabase/seed.sql` を実行
   (Supabase CLI を使う場合は `supabase link` 後に `supabase db push`)
3. **Authentication > Sign In / Providers** で「Allow new users to sign up」をオフにする(団員は招待制)
4. **Authentication > URL Configuration** の Site URL に本番 URL、Redirect URLs に `<URL>/auth/confirm` を追加
5. **Authentication > Emails** のテンプレートのリンクを次のように変更する(サーバー側でトークンを検証するため)
   - Invite user: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/update-password`
6. 最初の管理者を作る: Authentication > Users から自分を招待(または作成)し、SQL エディタで
   ```sql
   update profiles set role = 'admin', name = '自分の名前' where id = (select id from auth.users where email = '自分のメール');
   ```

### 2. アプリ

```bash
cp .env.example .env.local   # 値を設定
npm install
npm run dev
```

VAPID キーは次で生成する。

```bash
npx web-push generate-vapid-keys
```

### 3. 通知の送信ジョブ

`notifications` テーブルに登録された送信予定を、定期実行で `/api/cron/notifications` が送る。
数分おきに次のリクエストを送るよう設定する(Vercel Cron、Supabase の pg_cron + pg_net、GitHub Actions など)。

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<URL>/api/cron/notifications
```

## 権限

| 役割 | できること |
| --- | --- |
| 団員(member) | 予定の閲覧、自分の出欠回答(締切まで)、自分のプロフィール・連絡先の編集 |
| パトリ(part_leader) | 上記 + 自パートの出欠閲覧・代理入力(締切後も可)、団員一覧の閲覧、曲目の登録、自パートのAD開催・合格入力 |
| 管理者(admin) | すべて。予定の登録、団員の招待・編集など |

役割・パート・在籍状況・入団日は管理者しか変更できない(本人の更新は DB のトリガーで拒否)。

## うまくいかないとき

- **ログインしてもログイン画面に戻る / 「団員情報が見つかりません」と出る**
  画面の「詳細」に `permission denied for table ...` と出る場合は、テーブルの権限(GRANT)がありません。
  `20261211000000_grants.sql` を実行してください。
  それ以外の場合は、Auth のユーザーに対応する `profiles` 行がありません。`supabase/migrations/` の SQL がすべて適用されているか確認してください。
  `20261210000000_ensure_profile.sql` を適用すると、既存ユーザーの行が補われます。確認用 SQL:
  ```sql
  select u.email, p.id is not null as has_profile, p.role
  from auth.users u left join public.profiles p on p.id = u.id;
  ```

## RLS のテスト

ローカルの PostgreSQL(16 以降)で、Supabase の `auth` をスタブしてマイグレーションと権限を確認できる。

```bash
PGHOST=localhost PGUSER=postgres ./supabase/tests/run.sh
```

出力の `--- ... (expect ...)` の行と実際の結果を見比べる。
