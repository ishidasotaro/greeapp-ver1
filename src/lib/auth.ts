import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile, Role } from "./types";

const PROFILE_COLUMNS = "id, name, name_kana, part_id, role, status, joined_on";

/**
 * ログイン中の団員を取得(リクエスト内でキャッシュ)
 *  - 未ログイン: user = null
 *  - ログイン済みだが profiles が無く作成もできない: profile = null
 */
export const getCurrentSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null, profileErrors: [] as string[] };

  const errors: string[] = [];
  const load = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", user.id)
      .maybeSingle<Profile>();
    if (error) errors.push(`profiles の読み込み: ${error.message}${error.code ? ` [${error.code}]` : ""}`);
    return data;
  };

  let profile = await load();
  if (!profile) {
    // マイグレーション適用前に作られたユーザーなど。団員として自動作成する
    const { error } = await supabase.rpc("ensure_my_profile");
    if (error) errors.push(`ensure_my_profile: ${error.message}${error.code ? ` [${error.code}]` : ""}`);
    profile = await load();
    if (!profile && errors.length === 0) errors.push("profiles に行がなく、自動作成もされませんでした");
  }
  if (!profile) console.error("profile not available:", errors.join(" / "));
  return { supabase, user, profile: profile ?? null, profileErrors: profile ? [] : errors };
});

export async function getCurrentMember() {
  const { supabase, user, profile } = await getCurrentSession();
  if (!user || !profile) return null;
  return { supabase, user, profile };
}

export async function requireMember() {
  const { supabase, user, profile } = await getCurrentSession();
  if (!user) redirect("/login");
  // ログイン済みなのに団員情報が無い場合は、ログイン画面で原因を表示する(無言で戻さない)
  if (!profile) redirect("/login?error=profile");
  return { supabase, user, profile };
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
