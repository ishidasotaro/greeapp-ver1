"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { MEMBER_STATUS_LABELS, ROLE_LABELS } from "@/lib/labels";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState, MemberStatus, Role } from "@/lib/types";

const ROLES = Object.keys(ROLE_LABELS) as Role[];
const STATUSES = Object.keys(MEMBER_STATUS_LABELS) as MemberStatus[];

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

/** 団員を招待(招待メール送信 → 本人がパスワードを設定) */
export async function inviteMember(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole("admin");

  const email = str(fd, "email");
  const name = str(fd, "name");
  const name_kana = str(fd, "name_kana");
  const part_id = str(fd, "part_id") || null;
  const role = str(fd, "role") as Role;
  if (!email || !name) return { error: "メールアドレスと氏名は必須です" };
  if (!ROLES.includes(role)) return { error: "役割を選択してください" };

  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return { error: (e as Error).message };
  }

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { name, name_kana },
    redirectTo: `${await siteUrl()}/auth/confirm?next=${encodeURIComponent("/update-password?next=/welcome")}`,
  });
  if (error || !data.user) {
    return { error: `招待できませんでした(${error?.message ?? "不明なエラー"})` };
  }

  // profiles はトリガーで作成済み。パートと役割を設定する
  const { error: upErr } = await admin
    .from("profiles")
    .update({ part_id, role, name, name_kana })
    .eq("id", data.user.id);
  if (upErr) return { error: `招待しましたが、パート・役割の設定に失敗しました(${upErr.message})` };

  revalidatePath("/members");
  return { message: `${name} さんに招待メールを送信しました` };
}

/** 団員情報の更新(管理者) */
export async function updateMember(profileId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireRole("admin");

  const role = str(fd, "role") as Role;
  const status = str(fd, "status") as MemberStatus;
  const name = str(fd, "name");
  if (!name) return { error: "氏名を入力してください" };
  if (!ROLES.includes(role)) return { error: "役割を選択してください" };
  if (!STATUSES.includes(status)) return { error: "在籍状況を選択してください" };
  if (profileId === profile.id && role !== "admin") {
    return { error: "自分自身の管理者権限は外せません(他の管理者に依頼してください)" };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      name,
      name_kana: str(fd, "name_kana"),
      part_id: str(fd, "part_id") || null,
      role,
      status,
      joined_on: str(fd, "joined_on") || null,
    })
    .eq("id", profileId);
  if (error) return { error: `保存できませんでした(${error.message})` };

  const { error: cErr } = await supabase.from("member_contacts").upsert({
    profile_id: profileId,
    email: str(fd, "contact_email") || null,
    phone: str(fd, "phone") || null,
  });
  if (cErr) return { error: `連絡先を保存できませんでした(${cErr.message})` };

  revalidatePath("/members");
  redirect("/members");
}
