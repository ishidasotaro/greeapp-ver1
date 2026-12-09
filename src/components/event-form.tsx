import { ActionForm, SubmitButton } from "@/components/action-form";
import { toLocalInput } from "@/lib/format";
import { EVENT_TYPE_LABELS } from "@/lib/labels";
import type { ActionState, EventRow, EventType, Part } from "@/lib/types";

export function EventForm({
  action,
  parts,
  event,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  parts: Part[];
  event?: EventRow;
}) {
  return (
    <ActionForm action={action} className="card space-y-4">
      <div>
        <span className="label">種別</span>
        <div className="flex gap-2">
          {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((t) => (
            <label key={t} className="flex-1 cursor-pointer">
              <input type="radio" name="type" value={t} defaultChecked={(event?.type ?? "practice") === t} className="peer sr-only" />
              <span className="block rounded-lg border border-stone-300 py-2 text-center text-sm peer-checked:border-indigo-700 peer-checked:bg-indigo-50 peer-checked:font-bold peer-checked:text-indigo-800">
                {EVENT_TYPE_LABELS[t]}
              </span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="title">タイトル</label>
        <input id="title" name="title" required defaultValue={event?.title} className="input" placeholder="例: 通常練習" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="starts_at">開始日時</label>
          <input id="starts_at" name="starts_at" type="datetime-local" required defaultValue={toLocalInput(event?.starts_at)} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="ends_at">終了日時</label>
          <input id="ends_at" name="ends_at" type="datetime-local" defaultValue={toLocalInput(event?.ends_at)} className="input" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="location">場所</label>
        <input id="location" name="location" defaultValue={event?.location ?? ""} className="input" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="target_part_id">対象</label>
          <select id="target_part_id" name="target_part_id" defaultValue={event?.target_part_id ?? ""} className="input">
            <option value="">全体</option>
            {parts.map((p) => (
              <option key={p.id} value={p.id}>{p.name}のみ</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="rsvp_deadline">出欠の回答締切</label>
          <input id="rsvp_deadline" name="rsvp_deadline" type="datetime-local" defaultValue={toLocalInput(event?.rsvp_deadline)} className="input" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="note">メモ</label>
        <textarea id="note" name="note" rows={4} defaultValue={event?.note ?? ""} className="input" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="notify" defaultChecked={!event} className="size-4" />
        対象の団員に通知する
      </label>
      <SubmitButton className="btn-primary w-full">{event ? "保存する" : "登録する"}</SubmitButton>
    </ActionForm>
  );
}
