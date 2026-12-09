import type { AttendanceStatus, EventType, MemberStatus, Role } from "./types";

export const ROLE_LABELS: Record<Role, string> = {
  member: "団員",
  part_leader: "パトリ",
  admin: "管理者",
};

export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  active: "在籍",
  on_leave: "休団",
  left: "退団",
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  practice: "練習",
  concert: "本番",
  other: "その他",
};

export const EVENT_TYPE_COLORS: Record<EventType, string> = {
  practice: "bg-sky-100 text-sky-800",
  concert: "bg-rose-100 text-rose-800",
  other: "bg-stone-200 text-stone-700",
};

export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  "present",
  "late",
  "early_leave",
  "undecided",
  "absent",
];

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: "出席",
  absent: "欠席",
  undecided: "未定",
  late: "遅刻",
  early_leave: "早退",
};

export const ATTENDANCE_COLORS: Record<AttendanceStatus, string> = {
  present: "bg-emerald-100 text-emerald-800",
  late: "bg-amber-100 text-amber-800",
  early_leave: "bg-amber-100 text-amber-800",
  undecided: "bg-stone-200 text-stone-700",
  absent: "bg-rose-100 text-rose-800",
};
