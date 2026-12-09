import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { MEMBER_STATUS_LABELS, ROLE_LABELS } from "@/lib/labels";
import { fetchParts } from "@/lib/queries";
import type { MemberContact, MemberStatus, Profile, Role } from "@/lib/types";
import { updateMember } from "../actions";

export const metadata: Metadata = { title: "団員の編集" };

export default async function MemberEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireRole("admin");
  const [parts, { data: m }, { data: c }] = await Promise.all([
    fetchParts(supabase),
    supabase.from("profiles").select("id, name, name_kana, part_id, role, status, joined_on").eq("id", id).maybeSingle<Profile>(),
    supabase.from("member_contacts").select("profile_id, email, phone").eq("profile_id", id).maybeSingle<MemberContact>(),
  ]);
  if (!m) notFound();

  return (
    <div>
      <PageHeader title="団員の編集" back="/members" />
      <ActionForm action={updateMember.bind(null, id)} className="card space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="name">氏名</label>
            <input id="name" name="name" required defaultValue={m.name} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="name_kana">ふりがな</label>
            <input id="name_kana" name="name_kana" defaultValue={m.name_kana} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="part_id">パート</label>
            <select id="part_id" name="part_id" defaultValue={m.part_id ?? ""} className="input">
              <option value="">未設定</option>
              {parts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="role">役割</label>
            <select id="role" name="role" defaultValue={m.role} className="input">
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="status">在籍状況</label>
            <select id="status" name="status" defaultValue={m.status} className="input">
              {(Object.keys(MEMBER_STATUS_LABELS) as MemberStatus[]).map((s) => (
                <option key={s} value={s}>{MEMBER_STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="joined_on">入団日</label>
            <input id="joined_on" name="joined_on" type="date" defaultValue={m.joined_on ?? ""} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="contact_email">連絡用メール</label>
            <input id="contact_email" name="contact_email" type="email" defaultValue={c?.email ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="phone">電話番号</label>
            <input id="phone" name="phone" type="tel" defaultValue={c?.phone ?? ""} className="input" />
          </div>
        </div>
        <SubmitButton className="btn-primary w-full">保存する</SubmitButton>
      </ActionForm>
    </div>
  );
}
