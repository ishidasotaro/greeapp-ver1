import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile, Role } from "./types";

/** ログイン中の団員を取得(リクエスト内でキャッシュ) */
export const getCurrentMember = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, name_kana, part_id, role, status, joined_on")
    .eq("id", user.id)
    .single<Profile>();
  if (!profile) return null;
  return { supabase, user, profile };
});

export async function requireMember() {
  const member = await getCurrentMember();
  if (!member) redirect("/login");
  return member;
}

/** 指定した役割でなければ 404 */
export async function requireRole(...roles: Role[]) {
  const member = await requireMember();
  if (!roles.includes(member.profile.role)) notFound();
  return member;
}

export function isAdmin(p: Pick<Profile, "role">) {
  return p.role === "admin";
}

export function isLeaderOrAdmin(p: Pick<Profile, "role">) {
  return p.role === "admin" || p.role === "part_leader";
}

/** 予定がその団員の対象か(対象パートが空なら全体向け) */
export function isEventTarget(event: { target_part_id: string | null }, p: Pick<Profile, "part_id">) {
  return !event.target_part_id || event.target_part_id === p.part_id;
}
