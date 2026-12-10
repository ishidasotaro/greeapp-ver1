import { NextResponse, type NextRequest } from "next/server";
import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * 通知の送信ジョブ。定期実行(Vercel Cron 等)から
 *   Authorization: Bearer <CRON_SECRET>
 * 付きで呼び出す。送信予定時刻を過ぎた pending の通知をチャンネルごとに送る。
 */
export const dynamic = "force-dynamic";

type NotificationRow = {
  id: string;
  channel: "push" | "line";
  profile_id: string;
  title: string;
  body: string;
  url: string | null;
};

type SubscriptionRow = {
  id: string;
  profile_id: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env;
  if (!pub || !priv || !subject) {
    return NextResponse.json({ error: "VAPID keys are not configured" }, { status: 500 });
  }
  webpush.setVapidDetails(subject, pub, priv);

  const supabase = createAdminClient();
  const { data: queue, error } = await supabase
    .from("notifications")
    .select("id, channel, profile_id, title, body, url")
    .eq("status", "pending")
    .eq("channel", "push") // LINE はフェーズ6で追加
    .lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at")
    .limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const items = (queue ?? []) as NotificationRow[];
  const profileIds = [...new Set(items.map((n) => n.profile_id))];
  const { data: subsData } = profileIds.length
    ? await supabase.from("push_subscriptions").select("id, profile_id, endpoint, keys").in("profile_id", profileIds)
    : { data: [] };
  const subsByProfile = new Map<string, SubscriptionRow[]>();
  for (const s of (subsData ?? []) as SubscriptionRow[]) {
    subsByProfile.set(s.profile_id, [...(subsByProfile.get(s.profile_id) ?? []), s]);
  }

  let sent = 0;
  let failed = 0;
  const expired = new Set<string>();

  for (const n of items) {
    const subs = subsByProfile.get(n.profile_id) ?? [];
    const payload = JSON.stringify({ title: n.title, body: n.body, url: n.url ?? "/" });
    let delivered = false;
    for (const s of subs) {
      if (expired.has(s.id)) continue;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 60 * 60 * 24 });
        delivered = true;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) expired.add(s.id); // 失効した購読
      }
    }
    // 宛先端末がない場合も「送信済み」とし、キューに残さない(履歴として残る)
    const status = delivered || subs.length === 0 ? "sent" : "failed";
    if (status === "sent") sent++;
    else failed++;
    await supabase.from("notifications").update({ status, sent_at: new Date().toISOString() }).eq("id", n.id);
  }

  if (expired.size) await supabase.from("push_subscriptions").delete().in("id", [...expired]);

  return NextResponse.json({ processed: items.length, sent, failed, expiredSubscriptions: expired.size });
}
