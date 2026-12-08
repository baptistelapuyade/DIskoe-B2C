import { notFound } from "next/navigation";

import { CaptureFlyerViewScreen } from "@/components/capture/screens";
import { safeBack } from "@/lib/capture/back";
import { loadCaptureRunForEvent } from "@/lib/capture/load";
import { requireOwnedEvent } from "@/lib/event/load";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// One flyer of the reading an event draft was made from, large (Figma
// EVT-00k), opened from the steps "date and time" and "price and access" on a
// small screen. The originals are kept only while the draft is open; once they
// are gone there is nothing to show.
export default async function EventFlyerViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ n?: string; back?: string }>;
}) {
  const { eventId } = await params;
  const { n, back } = await searchParams;
  const base = `/organizer/events/${eventId}`;

  await requireOwnedEvent(eventId, `${base}/flyer`);

  const run = await loadCaptureRunForEvent(await createClient(), eventId);
  const flyer = run?.flyers[Number(n) - 1];

  if (!flyer) notFound();

  return (
    <CaptureFlyerViewScreen
      lang={await getLang()}
      closeHref={safeBack(back, `${base}/edit/time`)}
      flyer={flyer}
    />
  );
}
