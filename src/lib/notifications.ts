import type { SupabaseClient } from "@supabase/supabase-js";

type NotificationInput = {
  type: string;
  title: string;
  body?: string;
  url?: string;
  scheduledAt?: string;
};

/**
 * 通知を送信キュー(notifications)に登録する。実際の送信は定期実行(/api/cron/notifications)が行う。
 * LINE を追加するときは channel を増やすだけでよい。
 */
export async function enqueueNotifications(
  supabase: SupabaseClient,
  profileIds: string[],
  input: NotificationInput,
  channels: ("push" | "line")[] = ["push"],
) {
  if (profileIds.length === 0) return { error: null };
  const rows = profileIds.flatMap((profile_id) =>
    channels.map((channel) => ({
      channel,
      profile_id,
      type: input.type,
      title: input.title,
      body: input.body ?? "",
      url: input.url ?? null,
      scheduled_at: input.scheduledAt ?? new Date().toISOString(),
    })),
  );
  const { error } = await supabase.from("notifications").insert(rows);
  return { error };
}
