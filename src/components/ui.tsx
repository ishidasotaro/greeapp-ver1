import Link from "next/link";
import {
  ATTENDANCE_COLORS,
  ATTENDANCE_LABELS,
  EVENT_TYPE_COLORS,
  EVENT_TYPE_LABELS,
  ROLE_LABELS,
} from "@/lib/labels";
import type { AttendanceStatus, EventType, Role } from "@/lib/types";

export function PageHeader({
  title,
  back,
  action,
}: {
  title: string;
  back?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center gap-2">
      {back && (
        <Link href={back} className="-ml-2 rounded-lg px-2 py-1 text-stone-500 hover:bg-stone-100" aria-label="戻る">
          ‹
        </Link>
      )}
      <h1 className="flex-1 text-xl font-bold">{title}</h1>
      {action}
    </div>
  );
}

export function AttendanceBadge({ status }: { status: AttendanceStatus | null | undefined }) {
  if (!status) return <span className="badge bg-yellow-100 text-yellow-800">未回答</span>;
  return <span className={`badge ${ATTENDANCE_COLORS[status]}`}>{ATTENDANCE_LABELS[status]}</span>;
}

export function EventTypeBadge({ type }: { type: EventType }) {
  return <span className={`badge ${EVENT_TYPE_COLORS[type]}`}>{EVENT_TYPE_LABELS[type]}</span>;
}

export function RoleBadge({ role }: { role: Role }) {
  if (role === "member") return null;
  const color = role === "admin" ? "bg-indigo-100 text-indigo-800" : "bg-teal-100 text-teal-800";
  return <span className={`badge ${color}`}>{ROLE_LABELS[role]}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">{children}</p>;
}
