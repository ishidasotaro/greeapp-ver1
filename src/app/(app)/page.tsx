import Link from "next/link";
import { EventListItem } from "@/components/event-list-item";
import { Empty } from "@/components/ui";
import { isEventTarget, requireMember } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { fetchMyAttendances, fetchParts, fetchUpcomingEvents, partNameMap } from "@/lib/queries";
import type { Announcement } from "@/lib/types";

export default async function HomePage() {
  const { supabase, profile } = await requireMember();

  const [events, parts, announcementsRes, pushRes] = await Promise.all([
    fetchUpcomingEvents(supabase, 60),
    fetchParts(supabase),
    supabase
      .from("announcements")
      .select("id, title, body, target_part_id, published_at")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .limit(3),
    supabase.from("push_subscriptions").select("id", { count: "exact", head: true }),
  ]);
  const partNames = partNameMap(parts);
  const mine = await fetchMyAttendances(supabase, profile.id, events.map((e) => e.id));

  const targetEvents = events.filter((e) => isEventTarget(e, profile));
  const now = Date.now();
  const unanswered = targetEvents.filter(
    (e) => !mine.has(e.id) && (!e.rsvp_deadline || new Date(e.rsvp_deadline).getTime() > now),
  );
  const upcoming = targetEvents.slice(0, 5);
  const announcements = (announcementsRes.data ?? []) as Announcement[];
  const hasPush = (pushRes.count ?? 0) > 0;

  return (
    <div className="space-y-6">
      {!hasPush && (
        <Link href="/welcome" className="card block border-indigo-200 bg-indigo-50">
          <p className="font-bold text-indigo-900">📲 はじめに設定しましょう</p>
          <p className="text-sm text-indigo-800">ホーム画面への追加と通知の設定はこちら</p>
        </Link>
      )}

      <section>
        <h2 className="section-title">
          未回答の出欠 {unanswered.length > 0 && <span className="badge ml-1 bg-yellow-100 text-yellow-800">{unanswered.length}件</span>}
        </h2>
        {unanswered.length === 0 ? (
          <Empty>未回答の予定はありません 🎉</Empty>
        ) : (
          <ul className="space-y-2">
            {unanswered.map((e) => (
              <li key={e.id}>
                <Link href={`/events/${e.id}`} className="card flex items-center justify-between gap-2 border-yellow-300 hover:bg-yellow-50">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{e.title}</p>
                    <p className="text-sm text-stone-600">
                      {formatDateTime(e.starts_at)}
                      {e.rsvp_deadline && <span className="ml-2 text-rose-700">締切 {formatDateTime(e.rsvp_deadline)}</span>}
                    </p>
                  </div>
                  <span className="btn-primary shrink-0 px-3 py-1">回答する</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="section-title">直近の予定</h2>
          <Link href="/events" className="link text-sm">すべて見る</Link>
        </div>
        {upcoming.length === 0 ? (
          <Empty>予定はまだありません</Empty>
        ) : (
          <ul className="space-y-2">
            {upcoming.map((e) => (
              <li key={e.id}>
                <EventListItem
                  event={e}
                  isTarget
                  myStatus={mine.get(e.id)?.status}
                  partName={e.target_part_id ? partNames.get(e.target_part_id) : undefined}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {announcements.length > 0 && (
        <section>
          <h2 className="section-title">お知らせ</h2>
          <ul className="space-y-2">
            {announcements.map((a) => (
              <li key={a.id} className="card">
                <p className="text-xs text-stone-500">{a.published_at && formatDate(a.published_at)}</p>
                <p className="font-bold">{a.title}</p>
                <p className="line-clamp-2 text-sm whitespace-pre-wrap text-stone-600">{a.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
