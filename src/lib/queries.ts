import type { SupabaseClient } from "@supabase/supabase-js";
import type { Attendance, EventRow, Part } from "./types";

export const EVENT_COLUMNS =
  "id, type, title, starts_at, ends_at, location, note, rsvp_deadline, target_part_id";

export async function fetchParts(supabase: SupabaseClient) {
  const { data } = await supabase.from("parts").select("id, name, sort_order").order("sort_order");
  return (data ?? []) as Part[];
}

export function partNameMap(parts: Part[]) {
  return new Map(parts.map((p) => [p.id, p.name]));
}

/** 自分の出欠を event_id → status の Map で返す */
export async function fetchMyAttendances(supabase: SupabaseClient, profileId: string, eventIds: string[]) {
  if (eventIds.length === 0) return new Map<string, Attendance>();
  const { data } = await supabase
    .from("attendances")
    .select("event_id, profile_id, status, note, responded_at")
    .eq("profile_id", profileId)
    .in("event_id", eventIds);
  return new Map(((data ?? []) as Attendance[]).map((a) => [a.event_id, a]));
}

export async function fetchUpcomingEvents(supabase: SupabaseClient, limit = 100) {
  const { data } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .gte("starts_at", new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString())
    .order("starts_at")
    .limit(limit);
  return (data ?? []) as EventRow[];
}
