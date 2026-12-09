import type { Metadata } from "next";
import { EventForm } from "@/components/event-form";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { fetchParts } from "@/lib/queries";
import { saveEvent } from "../actions";

export const metadata: Metadata = { title: "予定の登録" };

export default async function NewEventPage() {
  const { supabase } = await requireRole("admin");
  const parts = await fetchParts(supabase);
  return (
    <div>
      <PageHeader title="予定の登録" back="/events" />
      <EventForm action={saveEvent.bind(null, null)} parts={parts} />
    </div>
  );
}
