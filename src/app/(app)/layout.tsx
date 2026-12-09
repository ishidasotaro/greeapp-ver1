import Link from "next/link";
import { BottomNav } from "@/components/bottom-nav";
import { isLeaderOrAdmin, requireMember } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireMember();

  const items = [
    { href: "/", label: "ホーム", icon: "🏠" },
    { href: "/events", label: "予定", icon: "📅" },
    ...(isLeaderOrAdmin(profile) ? [{ href: "/members", label: "団員", icon: "👥" }] : []),
    { href: "/mypage", label: "マイページ", icon: "👤" },
  ];

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link href="/" className="font-bold">🎵 合唱団アプリ</Link>
          <span className="text-sm text-stone-500">{profile.name || "名前未設定"} さん</span>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-28">{children}</main>
      <BottomNav items={items} />
    </>
  );
}
