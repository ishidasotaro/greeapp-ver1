import Link from "next/link";
import { formatRange } from "@/lib/format";
import type { AttendanceStatus, EventRow } from "@/lib/types";
import { AttendanceBadge, EventTypeBadge } from "./ui";

export function EventListItem({
  event,
  myStatus,
  isTarget,
  partName,
}: {
  event: EventRow;
  myStatus?: AttendanceStatus | null;
  isTarget: boolean;
  partName?: string;
}) {
  return (
    <Link href={`/events/${event.id}`} className="card block transition hover:border-indigo-300">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <EventTypeBadge type={event.type} />
            {partName && <span className="badge bg-violet-100 text-violet-800">{partName}</span>}
          </div>
          <p className="mt-1 truncate font-bold">{event.title}</p>
          <p className="text-sm text-stone-600">{formatRange(event.starts_at, event.ends_at)}</p>
          {event.location && <p className="truncate text-sm text-stone-500">📍 {event.location}</p>}
        </div>
        <div className="shrink-0">
          {isTarget ? <AttendanceBadge status={myStatus} /> : <span className="badge bg-stone-100 text-stone-500">対象外</span>}
        </div>
      </div>
    </Link>
  );
}
