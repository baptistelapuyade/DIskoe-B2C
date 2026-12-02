import { redirect } from "next/navigation";

import { firstOpenStep } from "@/lib/domain/event-steps";
import { loadOwnerEventView } from "@/lib/event/load";
import { redirectLiveEvent } from "@/lib/event/live-edit";

export const dynamic = "force-dynamic";

// "Continue editing" has no screen of its own (flow map EVT-08: back to the
// step where the draft stood). The old overview page, a wireframe with fixed
// German text and no Figma frame, is gone: this address only decides where to
// go. The first step that still lacks something comes first; a complete draft
// goes to the last step ("Mehr zum Abend"), which leads on to the checklist.
export default async function EditEventPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const view = await loadOwnerEventView(
    eventId,
    `/organizer/events/${eventId}/edit`,
  );
  redirectLiveEvent(view.event, eventId);
  const { form } = view;
  const open = firstOpenStep({
    title: form.title.trim() !== "",
    format: form.format !== "",
    start: form.startDate !== "" && form.startTime !== "",
    place:
      form.placeName.trim() !== "" &&
      form.addressLine.trim() !== "" &&
      form.city.trim() !== "",
    price: form.priceModel !== "",
    access: form.accessKinds.length > 0,
    image: view.image !== null,
    atmosphere:
      form.atmosphereTags.length > 0 ||
      form.atmosphereDescription.trim() !== "",
  });

  redirect(`/organizer/events/${eventId}/edit/${open ?? "more"}`);
}
