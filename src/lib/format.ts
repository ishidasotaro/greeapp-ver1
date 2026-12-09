const TZ = "Asia/Tokyo";

function parts(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const f = new Intl.DateTimeFormat("ja-JP", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const map: Record<string, string> = {};
  for (const p of f.formatToParts(d)) map[p.type] = p.value;
  return map;
}

/** 12/10(木) */
export function formatDate(iso: string | Date) {
  const p = parts(iso);
  return `${Number(p.month)}/${Number(p.day)}(${p.weekday})`;
}

/** 19:00 */
export function formatTime(iso: string | Date) {
  const p = parts(iso);
  return `${p.hour}:${p.minute}`;
}

/** 12/10(木) 19:00 */
export function formatDateTime(iso: string | Date) {
  return `${formatDate(iso)} ${formatTime(iso)}`;
}

/** 12/10(木) 19:00〜21:00 */
export function formatRange(start: string, end: string | null) {
  if (!end) return `${formatDateTime(start)}〜`;
  const sameDay = dateKey(start) === dateKey(end);
  return sameDay
    ? `${formatDateTime(start)}〜${formatTime(end)}`
    : `${formatDateTime(start)}〜${formatDateTime(end)}`;
}

/** 日本時間の YYYY-MM-DD */
export function dateKey(iso: string | Date) {
  const p = parts(iso);
  return `${p.year}-${p.month}-${p.day}`;
}

/** <input type="datetime-local"> 用(日本時間) */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const p = parts(iso);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** datetime-local の値(日本時間)を ISO 文字列に。空なら null */
export function fromLocalInput(value: FormDataEntryValue | null) {
  const v = typeof value === "string" ? value.trim() : "";
  if (!v) return null;
  const d = new Date(`${v}:00+09:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
