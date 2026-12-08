import { notFound, redirect } from "next/navigation";

import { CaptureFlyerViewScreen } from "@/components/capture/screens";
import { requireOwner } from "@/lib/auth/server";
import { safeBack } from "@/lib/capture/back";
import { loadOpenCaptureRun } from "@/lib/capture/load";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// One flyer of the open reading, large (Figma EVT-00k). Reached from the
// flyer banner beside the result and the steps on a small screen. Without an
// open reading there is nothing to show: back to the start of a new event.
export default async function FlyerViewPage({
  searchParams,
}: {
  searchParams: Promise<{ profile?: string; n?: string; back?: string }>;
}) {
  const access = await requireOwner("/organizer/events/new");
  const { profile: requested, n, back } = await searchParams;
  const chosen = access.profiles.find((profile) => profile.id === requested);

  if (!chosen) notFound();

  const run = await loadOpenCaptureRun(await createClient(), chosen.id);

  if (!run) redirect(`/organizer/events/new?profile=${chosen.id}`);

  const flyer = run.flyers[Number(n) - 1];

  if (!flyer) notFound();

  return (
    <CaptureFlyerViewScreen
      lang={await getLang()}
      closeHref={safeBack(back, `/organizer/events/new?profile=${chosen.id}`)}
      flyer={flyer}
    />
  );
}
