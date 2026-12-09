import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventForm } from "@/components/event-form";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { EVENT_COLUMNS, fetchParts } from "@/lib/queries";
import type { EventRow } from "@/lib/types";
import { saveEvent } from "../../actions";

export const metadata: Metadata = { title: "予定の編集" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireRole("admin");
  const [{ data: event }, parts] = await Promise.all([
    supabase.from("events").select(EVENT_COLUMNS).eq("id", id).maybeSingle<EventRow>(),
    fetchParts(supabase),
  ]);
  if (!event) notFound();
  return (
    <div>
      <PageHeader title="予定の編集" back={`/events/${id}`} />
      <EventForm action={saveEvent.bind(null, id)} parts={parts} event={event} />
    </div>
  );
}
