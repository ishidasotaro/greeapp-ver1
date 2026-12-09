import Link from "next/link";
import type { Metadata } from "next";
import { EventListItem } from "@/components/event-list-item";
import { Empty, PageHeader } from "@/components/ui";
import { isAdmin, isEventTarget, requireMember } from "@/lib/auth";
import { dateKey } from "@/lib/format";
import { EVENT_COLUMNS, fetchMyAttendances, fetchParts, partNameMap } from "@/lib/queries";
import type { EventRow } from "@/lib/types";

export const metadata: Metadata = { title: "予定" };

type View = "upcoming" | "past" | "calendar";

function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  // 日本時間の月初〜翌月初
  const start = new Date(`${y}-${String(m).padStart(2, "0")}-01T00:00:00+09:00`);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const end = new Date(`${ny}-${String(nm).padStart(2, "0")}-01T00:00:00+09:00`);
  return { y, m, start, end };
}

function shiftMonth(month: string, diff: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + diff, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; month?: string }>;
}) {
  const sp = await searchParams;
  const view: View = sp.view === "past" || sp.view === "calendar" ? sp.view : "upcoming";
  const { supabase, profile } = await requireMember();
  const parts = await fetchParts(supabase);
  const partNames = partNameMap(parts);

  const nowIso = new Date().toISOString();
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : dateKey(new Date()).slice(0, 7);
  const range = monthRange(month);

  let query = supabase.from("events").select(EVENT_COLUMNS);
  if (view === "upcoming") query = query.gte("starts_at", nowIso).order("starts_at").limit(100);
  else if (view === "past") query = query.lt("starts_at", nowIso).order("starts_at", { ascending: false }).limit(50);
  else query = query.gte("starts_at", range.start.toISOString()).lt("starts_at", range.end.toISOString()).order("starts_at");
  const { data } = await query;
  const events = (data ?? []) as EventRow[];
  const mine = await fetchMyAttendances(supabase, profile.id, events.map((e) => e.id));

  const tabs: { key: View; label: string }[] = [
    { key: "upcoming", label: "今後" },
    { key: "calendar", label: "カレンダー" },
    { key: "past", label: "過去" },
  ];

  return (
    <div>
      <PageHeader
        title="予定"
        action={isAdmin(profile) && <Link href="/events/new" className="btn-primary">＋ 登録</Link>}
      />
      <div className="mb-4 flex rounded-lg bg-stone-100 p-1 text-sm">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/events?view=${t.key}`}
            className={`flex-1 rounded-md py-1.5 text-center ${view === t.key ? "bg-white font-bold shadow-sm" : "text-stone-600"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {view === "calendar" ? (
        <Calendar month={month} events={events} isTarget={(e) => isEventTarget(e, profile)} answered={(id) => mine.has(id)} />
      ) : events.length === 0 ? (
        <Empty>{view === "upcoming" ? "今後の予定はありません" : "過去の予定はありません"}</Empty>
      ) : (
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={e.id}>
              <EventListItem
                event={e}
                isTarget={isEventTarget(e, profile)}
                myStatus={mine.get(e.id)?.status}
                partName={e.target_part_id ? partNames.get(e.target_part_id) : undefined}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Calendar({
  month,
  events,
  isTarget,
  answered,
}: {
  month: string;
  events: EventRow[];
  isTarget: (e: EventRow) => boolean;
  answered: (id: string) => boolean;
}) {
  const { y, m } = monthRange(month);
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = dateKey(new Date());

  const byDay = new Map<string, EventRow[]>();
  for (const e of events) {
    const k = dateKey(e.starts_at);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <div className="card p-2">
      <div className="mb-2 flex items-center justify-between px-2">
        <Link href={`/events?view=calendar&month=${shiftMonth(month, -1)}`} className="btn-secondary px-3 py-1">‹</Link>
        <p className="font-bold">{y}年{m}月</p>
        <Link href={`/events?view=calendar&month=${shiftMonth(month, 1)}`} className="btn-secondary px-3 py-1">›</Link>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-stone-500">
        {["日", "月", "火", "水", "木", "金", "土"].map((d, i) => (
          <div key={d} className={`py-1 ${i === 0 ? "text-rose-600" : i === 6 ? "text-sky-600" : ""}`}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-stone-200">
        {cells.map((d, i) => {
          if (!d) return <div key={i} className="min-h-16 bg-stone-50" />;
          const key = `${month}-${String(d).padStart(2, "0")}`;
          const list = byDay.get(key) ?? [];
          return (
            <div key={i} className="min-h-16 bg-white p-0.5">
              <div className={`mb-0.5 text-center text-xs ${key === today ? "mx-auto w-5 rounded-full bg-indigo-700 font-bold text-white" : "text-stone-600"}`}>
                {d}
              </div>
              {list.map((e) => (
                <Link
                  key={e.id}
                  href={`/events/${e.id}`}
                  className={`mb-0.5 block truncate rounded px-0.5 text-[10px] leading-4 ${
                    !isTarget(e)
                      ? "bg-stone-100 text-stone-400"
                      : answered(e.id)
                        ? "bg-indigo-100 text-indigo-800"
                        : "bg-yellow-100 text-yellow-900"
                  }`}
                >
                  {e.title}
                </Link>
              ))}
            </div>
          );
        })}
      </div>
      <p className="mt-2 px-2 text-xs text-stone-500">
        <span className="badge mr-1 bg-yellow-100 text-yellow-900">未回答</span>
        <span className="badge mr-1 bg-indigo-100 text-indigo-800">回答済み</span>
        <span className="badge bg-stone-100 text-stone-400">対象外</span>
      </p>
    </div>
  );
}
