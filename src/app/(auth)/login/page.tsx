import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { getCurrentSession } from "@/lib/auth";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "ログイン" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  // すでにログイン済みで団員情報もあれば、そのまま進む
  const session = await getCurrentSession();
  if (session.user && session.profile) redirect(safeNext);
  const profileMissing = !!session.user && !session.profile;
  return (
    <div className="card">
      <h1 className="mb-4 text-lg font-bold">ログイン</h1>
      {profileMissing ? (
        <div className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <p>ログインはできましたが、団員情報({session.user?.email})が見つかりません。</p>
          <p className="mt-1">
            データベースの設定(マイグレーションの適用)が済んでいない可能性があります。管理者に連絡してください。
          </p>
          <details className="mt-2" open>
            <summary className="cursor-pointer text-xs">詳細(管理者向け)</summary>
            <ul className="mt-1 list-disc pl-5 text-xs break-all">
              <li>接続先: {process.env.NEXT_PUBLIC_SUPABASE_URL}</li>
              <li>ユーザーID: {session.user?.id}</li>
              {session.profileErrors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          </details>
          <form action="/auth/signout" method="post" className="mt-2">
            <button type="submit" className="link">別のアカウントでログインする</button>
          </form>
        </div>
      ) : (
        error === "link" && (
          <p className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            リンクが無効か期限切れです。もう一度お試しください。
          </p>
        )
      )}
      <ActionForm action={signIn} className="space-y-4">
        <input type="hidden" name="next" value={safeNext} />
        <div>
          <label className="label" htmlFor="email">メールアドレス</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="password">パスワード</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
        </div>
        <SubmitButton className="btn-primary w-full" pendingText="ログイン中…">ログイン</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="link">パスワードを忘れた方</Link>
      </p>
    </div>
  );
}
