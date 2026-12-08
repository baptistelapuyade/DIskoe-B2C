import Link from "next/link";

import {
  CaptureEmptyScreen,
  CaptureFailedScreen,
  CaptureReadingScreen,
  CaptureResultScreen,
  CaptureStartScreen,
} from "@/components/capture/screens";
import { PageShell } from "@/components/ui/page-shell";
import { requireOwner } from "@/lib/auth/server";
import { isFirstEvent } from "@/lib/capture/first-event";
import { loadOpenCaptureRun } from "@/lib/capture/load";
import { isSlow } from "@/lib/domain/capture";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Start of a new event (Figma EVT-00a, 00a2) and, while a flyer or text is
// being read, the reading (EVT-00d to 00f). A profile has at most one open
// reading, so this page shows it whenever it exists, from the start page, from
// a bookmark or from a second tab. The manual path (EVT-01a) is
// `/organizer/events/new/manual`, the input (EVT-00b) `/new/material`. The
// choice between several profiles has no Figma screen; it stays a plain list.
export default async function NewEventPage({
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

  if (chosen) {
    const supabase = await createClient();
    const [run, first] = await Promise.all([
      loadOpenCaptureRun(supabase, chosen.id),
      isFirstEvent(chosen.id, "/organizer/events/new"),
    ]);

    if (!run) {
      return (
        <CaptureStartScreen lang={lang} profileId={chosen.id} first={first} />
      );
    }

    const props = { lang, profileId: chosen.id, first, run };

    switch (run.status) {
      case "queued":
      case "running":
        return (
          <CaptureReadingScreen
            {...props}
            slow={isSlow(run.status, run.createdAt, Date.now())}
          />
        );
      case "failed":
        return <CaptureFailedScreen {...props} />;
      case "empty":
        return <CaptureEmptyScreen {...props} />;
      default:
        return <CaptureResultScreen {...props} />;
    }
  }

  return (
    <PageShell context="DISKOE / Organizer" title={t(lang, "Z37.picker.title")}>
      <ul className="mt-6 flex flex-col gap-2">
        {access.profiles.map((profile) => (
          <li key={profile.id}>
            <Link
              href={`/organizer/events/new?profile=${profile.id}`}
              className="underline"
            >
              {profile.draftName ?? profile.slug}
            </Link>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
