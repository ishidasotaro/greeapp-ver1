import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { updatePassword } from "../actions";

export const metadata: Metadata = { title: "パスワード設定" };

export default async function UpdatePasswordPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="card">
      <h1 className="mb-2 text-lg font-bold">パスワードの設定</h1>
      <p className="mb-4 text-sm text-stone-600">新しいパスワードを入力してください(8文字以上)。</p>
      <ActionForm action={updatePassword} className="space-y-4">
        <input type="hidden" name="next" value={next ?? "/"} />
        <div>
          <label className="label" htmlFor="password">新しいパスワード</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="confirm">新しいパスワード(確認)</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className="input" />
        </div>
        <SubmitButton className="btn-primary w-full">設定する</SubmitButton>
      </ActionForm>
    </div>
  );
}
