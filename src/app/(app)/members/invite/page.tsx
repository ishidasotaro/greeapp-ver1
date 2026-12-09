import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/labels";
import { fetchParts } from "@/lib/queries";
import type { Role } from "@/lib/types";
import { inviteMember } from "../actions";

export const metadata: Metadata = { title: "団員の招待" };

export default async function InvitePage() {
  const { supabase } = await requireRole("admin");
  const parts = await fetchParts(supabase);
  return (
    <div>
      <PageHeader title="団員の招待" back="/members" />
      <ActionForm action={inviteMember} resetOnSuccess className="card space-y-4">
        <p className="text-sm text-stone-600">招待メールが届き、本人がリンクからパスワードを設定するとログインできます。</p>
        <div>
          <label className="label" htmlFor="email">メールアドレス</label>
          <input id="email" name="email" type="email" required className="input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="name">氏名</label>
            <input id="name" name="name" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="name_kana">ふりがな</label>
            <input id="name_kana" name="name_kana" className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="part_id">パート</label>
            <select id="part_id" name="part_id" className="input" defaultValue="">
              <option value="">未設定</option>
              {parts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="role">役割</label>
            <select id="role" name="role" className="input" defaultValue="member">
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </div>
        </div>
        <SubmitButton className="btn-primary w-full">招待メールを送る</SubmitButton>
      </ActionForm>
    </div>
  );
}
