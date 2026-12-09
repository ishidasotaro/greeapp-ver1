import Link from "next/link";
import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { requestPasswordReset } from "../actions";

export const metadata: Metadata = { title: "パスワード再設定" };

export default function ForgotPasswordPage() {
  return (
    <div className="card">
      <h1 className="mb-2 text-lg font-bold">パスワード再設定</h1>
      <p className="mb-4 text-sm text-stone-600">登録したメールアドレスに再設定用のリンクを送ります。</p>
      <ActionForm action={requestPasswordReset} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">メールアドレス</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <SubmitButton className="btn-primary w-full">送信する</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm">
        <Link href="/login" className="link">ログインに戻る</Link>
      </p>
    </div>
  );
}
