import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { AttendanceBadge, EventTypeBadge, PageHeader } from "@/components/ui";
import { isAdmin, isEventTarget, isLeaderOrAdmin, requireMember } from "@/lib/auth";
import { formatDateTime, formatRange } from "@/lib/format";
import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES } from "@/lib/labels";
import { EVENT_COLUMNS, fetchMyAttendances, fetchParts, partNameMap } from "@/lib/queries";
import type { EventRow } from "@/lib/types";
import { answerAttendance, deleteEvent } from "../actions";

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireMember();
  const { data } = await supabase.from("events").select(EVENT_COLUMNS).eq("id", id).maybeSingle<EventRow>();
  if (!data) notFound();
  const event = data;

  const [parts, mine] = await Promise.all([fetchParts(supabase), fetchMyAttendances(supabase, profile.id, [id])]);
  const my = mine.get(id);
  const target = isEventTarget(event, profile);
  const closed = !!event.rsvp_deadline && new Date(event.rsvp_deadline).getTime() <= Date.now();
  const partName = event.target_part_id ? partNameMap(parts).get(event.target_part_id) : null;

  return (
    <div className="space-y-4">
      <PageHeader title="予定詳細" back="/events" />

      <div className="card space-y-2">
        <div className="flex flex-wrap gap-1.5">
          <EventTypeBadge type={event.type} />
          <span className="badge bg-violet-100 text-violet-800">{partName ?? "全体"}</span>
        </div>
        <h2 className="text-lg font-bold">{event.title}</h2>
        <dl className="space-y-1 text-sm">
          <div className="flex gap-2"><dt className="w-16 shrink-0 text-stone-500">日時</dt><dd>{formatRange(event.starts_at, event.ends_at)}</dd></div>
          {event.location && (
            <div className="flex gap-2"><dt className="w-16 shrink-0 text-stone-500">場所</dt><dd>{event.location}</dd></div>
          )}
          {event.rsvp_deadline && (
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 text-stone-500">回答締切</dt>
              <dd className={closed ? "text-rose-700" : ""}>{formatDateTime(event.rsvp_deadline)}{closed && "(締切済み)"}</dd>
            </div>
          )}
        </dl>
        {event.note && <p className="rounded-lg bg-stone-50 p-3 text-sm whitespace-pre-wrap">{event.note}</p>}
      </div>

      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold">あなたの出欠</h3>
          {target && <AttendanceBadge status={my?.status} />}
        </div>
        {!target ? (
          <p className="text-sm text-stone-500">この予定はあなたのパートの対象外です。</p>
        ) : closed ? (
          <p className="text-sm text-stone-600">
            回答の締切を過ぎました。変更が必要な場合はパトリに連絡してください。
            {my?.note && <span className="mt-1 block text-stone-500">メモ: {my.note}</span>}
          </p>
        ) : (
          <ActionForm action={answerAttendance.bind(null, id)} className="space-y-3">
            <fieldset className="grid grid-cols-5 gap-1.5">
              <legend className="sr-only">出欠</legend>
              {ATTENDANCE_STATUSES.map((s) => (
                <label key={s} className="cursor-pointer">
                  <input type="radio" name="status" value={s} defaultChecked={my?.status === s} className="peer sr-only" required />
                  <span className="block rounded-lg border border-stone-300 py-2 text-center text-sm peer-checked:border-indigo-700 peer-checked:bg-indigo-700 peer-checked:font-bold peer-checked:text-white">
                    {ATTENDANCE_LABELS[s]}
                  </span>
                </label>
              ))}
            </fieldset>
            <div>
              <label htmlFor="note" className="label">メモ(遅刻・早退の時刻など)</label>
              <input id="note" name="note" defaultValue={my?.note ?? ""} className="input" maxLength={200} />
            </div>
            <SubmitButton className="btn-primary w-full">{my ? "回答を更新" : "回答する"}</SubmitButton>
          </ActionForm>
        )}
      </div>

      {isLeaderOrAdmin(profile) && (
        <div className="flex flex-wrap gap-2">
          <Link href={`/events/${id}/summary`} className="btn-secondary flex-1">📊 出欠集計</Link>
          {isAdmin(profile) && <Link href={`/events/${id}/edit`} className="btn-secondary flex-1">✏️ 編集</Link>}
        </div>
      )}
      {isAdmin(profile) && (
        <ActionForm action={deleteEvent.bind(null, id)} confirmMessage="この予定を削除しますか?出欠回答もすべて削除されます。">
          <SubmitButton className="btn-danger w-full">予定を削除</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
