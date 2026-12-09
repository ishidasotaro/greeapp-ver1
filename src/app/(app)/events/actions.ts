"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember, requireRole } from "@/lib/auth";
import { formatDateTime, fromLocalInput } from "@/lib/format";
import { ATTENDANCE_STATUSES, EVENT_TYPE_LABELS } from "@/lib/labels";
import { enqueueNotifications } from "@/lib/notifications";
import type { ActionState, AttendanceStatus, EventType } from "@/lib/types";

const EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS) as EventType[];

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function saveEvent(eventId: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireRole("admin");

  const type = str(fd, "type") as EventType;
  const title = str(fd, "title");
  const starts_at = fromLocalInput(fd.get("starts_at"));
  const ends_at = fromLocalInput(fd.get("ends_at"));
  const rsvp_deadline = fromLocalInput(fd.get("rsvp_deadline"));
  const target_part_id = str(fd, "target_part_id") || null;

  if (!EVENT_TYPES.includes(type)) return { error: "種別を選択してください" };
  if (!title) return { error: "タイトルを入力してください" };
  if (!starts_at) return { error: "開始日時を入力してください" };
  if (ends_at && ends_at < starts_at) return { error: "終了日時は開始日時より後にしてください" };

  const values = {
    type,
    title,
    starts_at,
    ends_at,
    rsvp_deadline,
    target_part_id,
    location: str(fd, "location") || null,
    note: str(fd, "note") || null,
  };

  let id = eventId;
  if (id) {
    const { error } = await supabase.from("events").update(values).eq("id", id);
    if (error) return { error: `保存できませんでした(${error.message})` };
  } else {
    const { data, error } = await supabase
      .from("events")
      .insert({ ...values, created_by: profile.id })
      .select("id")
      .single();
    if (error || !data) return { error: `登録できませんでした(${error?.message})` };
    id = data.id as string;
  }

  if (fd.get("notify") === "on") {
    let q = supabase.from("profiles").select("id").eq("status", "active");
    if (target_part_id) q = q.eq("part_id", target_part_id);
    const { data: targets } = await q;
    await enqueueNotifications(
      supabase,
      (targets ?? []).map((t) => t.id as string),
      {
        type: eventId ? "event_updated" : "event_created",
        title: eventId ? `予定が変更されました: ${title}` : `新しい予定: ${title}`,
        body: `${formatDateTime(starts_at)}${values.location ? ` @${values.location}` : ""} 出欠の回答をお願いします`,
        url: `/events/${id}`,
      },
    );
  }

  revalidatePath("/events");
  revalidatePath("/");
  redirect(`/events/${id}`);
}

export async function deleteEvent(eventId: string): Promise<ActionState> {
  const { supabase } = await requireRole("admin");
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) return { error: `削除できませんでした(${error.message})` };
  revalidatePath("/events");
  revalidatePath("/");
  redirect("/events");
}

function parseStatus(fd: FormData): AttendanceStatus | null {
  const s = str(fd, "status") as AttendanceStatus;
  return ATTENDANCE_STATUSES.includes(s) ? s : null;
}

/** 本人の出欠回答 */
export async function answerAttendance(eventId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, profile } = await requireMember();
  const status = parseStatus(fd);
  if (!status) return { error: "出欠を選択してください" };

  const { error } = await supabase.from("attendances").upsert(
    { event_id: eventId, profile_id: profile.id, status, note: str(fd, "note") || null },
    { onConflict: "event_id,profile_id" },
  );
  if (error) {
    return { error: error.code === "42501" ? "回答の締切を過ぎています。パトリに連絡してください" : `回答できませんでした(${error.message})` };
  }
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/");
  return { message: "回答しました" };
}

/** パトリ・管理者による代理入力(空を選ぶと回答を取り消す) */
export async function proxyAttendance(
  eventId: string,
  profileId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const { supabase } = await requireRole("admin", "part_leader");
  const raw = str(fd, "status");

  if (!raw) {
    const { error } = await supabase.from("attendances").delete().eq("event_id", eventId).eq("profile_id", profileId);
    if (error) return { error: error.message };
  } else {
    const status = parseStatus(fd);
    if (!status) return { error: "出欠を選択してください" };
    const { data, error } = await supabase
      .from("attendances")
      .upsert(
        { event_id: eventId, profile_id: profileId, status, note: str(fd, "note") || null },
        { onConflict: "event_id,profile_id" },
      )
      .select("event_id");
    if (error || !data?.length) return { error: "この団員の出欠は入力できません" };
  }
  revalidatePath(`/events/${eventId}/summary`);
  return { message: "保存しました" };
}
