"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import type { ActionState } from "@/lib/types";

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** 本人が変更できるのは氏名・ふりがな・連絡先のみ(役割やパートは DB のトリガーで保護) */
export async function updateMyProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireMember();
  const name = str(fd, "name");
  if (!name) return { error: "氏名を入力してください" };

  const { error } = await supabase
    .from("profiles")
    .update({ name, name_kana: str(fd, "name_kana") })
    .eq("id", profile.id);
  if (error) return { error: `保存できませんでした(${error.message})` };

  const { error: cErr } = await supabase.from("member_contacts").upsert({
    profile_id: profile.id,
    email: str(fd, "contact_email") || null,
    phone: str(fd, "phone") || null,
  });
  if (cErr) return { error: `連絡先を保存できませんでした(${cErr.message})` };

  revalidatePath("/", "layout");
  return { message: "保存しました" };
}

type PushSubscriptionJSON = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
};

export async function savePushSubscription(sub: PushSubscriptionJSON, userAgent: string) {
  const { supabase, profile } = await requireMember();
  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return { error: "購読情報が不正です" };
  // 別の団員が同じ端末で使っていた場合に備えて一度削除してから登録
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    profile_id: profile.id,
    endpoint: sub.endpoint,
    keys: sub.keys,
    user_agent: userAgent.slice(0, 300),
  });
  if (error) return { error: error.message };
  revalidatePath("/");
  return { error: null };
}

export async function deletePushSubscription(endpoint: string) {
  const { supabase } = await requireMember();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  revalidatePath("/");
  return { error: null };
}
