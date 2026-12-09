import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AttendanceBadge, PageHeader } from "@/components/ui";
import { isAdmin, requireRole } from "@/lib/auth";
import { formatRange } from "@/lib/format";
import { ATTENDANCE_COLORS, ATTENDANCE_LABELS, ATTENDANCE_STATUSES } from "@/lib/labels";
import { EVENT_COLUMNS, fetchParts } from "@/lib/queries";
import type { Attendance, AttendanceStatus, EventRow, Profile } from "@/lib/types";
import { proxyAttendance } from "../../actions";

export const metadata: Metadata = { title: "出欠集計" };

type Counts = Record<AttendanceStatus | "none", number>;
const emptyCounts = (): Counts => ({ present: 0, late: 0, early_leave: 0, undecided: 0, absent: 0, none: 0 });

export default async function SummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireRole("admin", "part_leader");

  const { data: event } = await supabase.from("events").select(EVENT_COLUMNS).eq("id", id).maybeSingle<EventRow>();
  if (!event) notFound();

  // 対象団員: 在籍中、対象パート指定があればそのパート。パトリは自パートのみ(RLS でも自パート分しか見えない)
  let mq = supabase.from("profiles").select("id, name, name_kana, part_id, role, status, joined_on").eq("status", "active");
  if (event.target_part_id) mq = mq.eq("part_id", event.target_part_id);
  if (!isAdmin(profile)) mq = mq.eq("part_id", profile.part_id ?? "00000000-0000-0000-0000-000000000000");

  const [parts, { data: membersData }, { data: attData }] = await Promise.all([
    fetchParts(supabase),
    mq.order("name_kana"),
    supabase.from("attendances").select("event_id, profile_id, status, note, responded_at").eq("event_id", id),
  ]);
  const members = (membersData ?? []) as Profile[];
  const att = new Map(((attData ?? []) as Attendance[]).map((a) => [a.profile_id, a]));

  const groups = [
    ...parts.map((p) => ({ id: p.id as string | null, name: p.name })),
    { id: null, name: "パート未設定" },
  ]
    .map((g) => ({ ...g, members: members.filter((m) => m.part_id === g.id) }))
    .filter((g) => g.members.length > 0);

  const total = emptyCounts();
  const countFor = (list: Profile[]) => {
    const c = emptyCounts();
    for (const m of list) c[att.get(m.id)?.status ?? "none"]++;
    return c;
  };
  for (const m of members) total[att.get(m.id)?.status ?? "none"]++;
  const unanswered = members.filter((m) => !att.has(m.id));

  return (
    <div className="space-y-4">
      <PageHeader title="出欠集計" back={`/events/${id}`} />
      <div className="card">
        <p className="font-bold">{event.title}</p>
        <p className="text-sm text-stone-600">{formatRange(event.starts_at, event.ends_at)}</p>
        {!isAdmin(profile) && <p className="mt-1 text-xs text-stone-500">※ 自パートの団員のみ表示しています</p>}
      </div>

      <section className="card">
        <h2 className="section-title">全体({members.length}人)</h2>
        <CountsRow counts={total} />
        {groups.length > 1 && (
          <table className="mt-3 w-full text-center text-sm">
            <thead className="text-xs text-stone-500">
              <tr>
                <th className="py-1 text-left">パート</th>
                {ATTENDANCE_STATUSES.map((s) => <th key={s}>{ATTENDANCE_LABELS[s]}</th>)}
                <th>未回答</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => {
                const c = countFor(g.members);
                return (
                  <tr key={g.name} className="border-t border-stone-100">
                    <td className="py-1.5 text-left">{g.name}</td>
                    {ATTENDANCE_STATUSES.map((s) => <td key={s}>{c[s] || "-"}</td>)}
                    <td className={c.none ? "font-bold text-yellow-700" : ""}>{c.none || "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h2 className="section-title">未回答者({unanswered.length}人)</h2>
        {unanswered.length === 0 ? (
          <p className="text-sm text-stone-500">全員回答済みです</p>
        ) : (
          <p className="text-sm">{unanswered.map((m) => m.name).join("、")}</p>
        )}
      </section>

      {groups.map((g) => (
        <section key={g.name} className="card">
          <h2 className="section-title">{g.name}</h2>
          <ul className="divide-y divide-stone-100">
            {g.members.map((m) => {
              const a = att.get(m.id);
              return (
                <li key={m.id} className="py-2">
                  <details>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="font-medium">{m.name}</span>
                        {a?.note && <span className="ml-2 text-xs text-stone-500">{a.note}</span>}
                      </span>
                      <AttendanceBadge status={a?.status} />
                    </summary>
                    <ActionForm action={proxyAttendance.bind(null, id, m.id)} className="mt-2 flex flex-wrap items-end gap-2 rounded-lg bg-stone-50 p-2">
                      <select name="status" defaultValue={a?.status ?? ""} className="input w-auto py-1 text-sm">
                        <option value="">未回答に戻す</option>
                        {ATTENDANCE_STATUSES.map((s) => <option key={s} value={s}>{ATTENDANCE_LABELS[s]}</option>)}
                      </select>
                      <input name="note" defaultValue={a?.note ?? ""} placeholder="メモ" className="input w-auto min-w-0 flex-1 py-1 text-sm" />
                      <SubmitButton className="btn-secondary py-1 text-sm" pendingText="…">代理入力</SubmitButton>
                    </ActionForm>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CountsRow({ counts }: { counts: Counts }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {ATTENDANCE_STATUSES.map((s) => (
        <span key={s} className={`badge ${ATTENDANCE_COLORS[s]} px-3 py-1 text-sm`}>
          {ATTENDANCE_LABELS[s]} {counts[s]}
        </span>
      ))}
      <span className="badge bg-yellow-100 px-3 py-1 text-sm text-yellow-800">未回答 {counts.none}</span>
    </div>
  );
}
