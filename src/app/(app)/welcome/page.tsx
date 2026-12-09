import Link from "next/link";
import type { Metadata } from "next";
import { PushToggle } from "@/components/push-toggle";
import { PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";

export const metadata: Metadata = { title: "はじめに" };

export default async function WelcomePage() {
  const { profile } = await requireMember();
  return (
    <div className="space-y-4">
      <PageHeader title="はじめに" />
      <p className="text-stone-700">
        ようこそ、{profile.name || "団員"}さん。アプリのように使えるよう、次の2つを設定してください。
      </p>

      <section className="card space-y-3">
        <h2 className="font-bold">① ホーム画面に追加</h2>
        <div className="text-sm text-stone-700">
          <p className="font-medium">iPhone(Safari)</p>
          <ol className="ml-5 list-decimal">
            <li>画面下の共有ボタン(□に↑)をタップ</li>
            <li>「ホーム画面に追加」を選択</li>
            <li>ホーム画面のアイコンから開き直す</li>
          </ol>
        </div>
        <div className="text-sm text-stone-700">
          <p className="font-medium">Android(Chrome)</p>
          <ol className="ml-5 list-decimal">
            <li>右上の「︙」メニューをタップ</li>
            <li>「ホーム画面に追加」または「アプリをインストール」を選択</li>
          </ol>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">② 通知を許可</h2>
        <p className="text-sm text-stone-700">新しい予定や出欠の締切をお知らせします。</p>
        <PushToggle />
      </section>

      <Link href="/" className="btn-primary w-full">ホームへ進む</Link>
    </div>
  );
}
