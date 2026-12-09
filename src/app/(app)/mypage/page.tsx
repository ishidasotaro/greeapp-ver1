import Link from "next/link";
import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PushToggle } from "@/components/push-toggle";
import { PageHeader, RoleBadge } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { fetchParts, partNameMap } from "@/lib/queries";
import type { MemberContact } from "@/lib/types";
import { updateMyProfile } from "./actions";

export const metadata: Metadata = { title: "マイページ" };

export default async function MyPage() {
  const { supabase, profile, user } = await requireMember();
  const [parts, { data: contact }] = await Promise.all([
    fetchParts(supabase),
    supabase.from("member_contacts").select("profile_id, email, phone").eq("profile_id", profile.id).maybeSingle<MemberContact>(),
  ]);
  const partName = profile.part_id ? partNameMap(parts).get(profile.part_id) : null;

  return (
    <div className="space-y-4">
      <PageHeader title="マイページ" />

      <div className="card flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-full bg-indigo-100 text-xl">🎤</div>
        <div>
          <p className="flex items-center gap-1.5 font-bold">{profile.name || "名前未設定"} <RoleBadge role={profile.role} /></p>
          <p className="text-sm text-stone-500">{partName ?? "パート未設定"} ・ {user.email}</p>
        </div>
      </div>

      <section className="card">
        <h2 className="section-title">プロフィール</h2>
        <ActionForm action={updateMyProfile} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="name">氏名</label>
              <input id="name" name="name" required defaultValue={profile.name} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="name_kana">ふりがな</label>
              <input id="name_kana" name="name_kana" defaultValue={profile.name_kana} className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="contact_email">連絡用メール</label>
            <input id="contact_email" name="contact_email" type="email" defaultValue={contact?.email ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="phone">電話番号</label>
            <input id="phone" name="phone" type="tel" defaultValue={contact?.phone ?? ""} className="input" />
          </div>
          <p className="text-xs text-stone-500">連絡先は本人と管理者のみが閲覧できます。パート・役割の変更は管理者に依頼してください。</p>
          <SubmitButton>保存する</SubmitButton>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="section-title">通知設定</h2>
        <PushToggle />
      </section>

      <section className="card space-y-2 text-sm">
        <Link href="/update-password?next=/mypage" className="link block">パスワードを変更する</Link>
        <Link href="/welcome" className="link block">ホーム画面への追加方法</Link>
      </section>

      <form action="/auth/signout" method="post">
        <button type="submit" className="btn-secondary w-full">ログアウト</button>
      </form>
    </div>
  );
}
