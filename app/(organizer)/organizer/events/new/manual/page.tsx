import { redirect } from "next/navigation";

import { EventStepScreen } from "@/components/event/step-screen";
import { requireOwner } from "@/lib/auth/server";
import { getLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

// First event, step 1 (Figma EVT-01a), the manual path: no draft exists until
// the first save ("Continue" or "Continue later"). It is the way out of the
// capture start (EVT-00a) and of the reading; the capture path to the same
// step with suggestions is a later step of wave 2.
export default async function ManualEventPage({
  searchParams,
}: {
  searchParams: Promise<{ profile?: string }>;
}) {
  const access = await requireOwner("/organizer/events/new");
  const { profile: requested } = await searchParams;
  const lang = await getLang();
  const chosen =
    access.profiles.find((profile) => profile.id === requested) ??
    (access.profiles.length === 1 ? access.profiles[0] : null);

  if (!chosen) {
    redirect("/organizer/events/new");
  }

  return (
    <EventStepScreen
      lang={lang}
      step="basics"
      eventId={null}
      profileId={chosen.id}
      backHref={`/organizer/events/new?profile=${chosen.id}`}
      initial={{}}
    />
  );
}
