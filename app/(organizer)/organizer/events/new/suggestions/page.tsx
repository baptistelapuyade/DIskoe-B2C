import { redirect } from "next/navigation";

import { SourceColumn } from "@/components/capture/source-cards";
import { EventStepScreen } from "@/components/event/step-screen";
import { requireOwner } from "@/lib/auth/server";
import { loadOpenCaptureRun } from "@/lib/capture/load";
import { basicsSuggestion, type BasicsField } from "@/lib/capture/suggest";
import type { PrimaryFormat } from "@/lib/domain/event-publication";
import { FORMAT_ID } from "@/lib/event/labels";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// First event, step 1 from a reading (Figma EVT-01d, 01d2): the same step as
// the manual path (EVT-01a), with the suggestions in the fields and the flyer
// or text beside it. No draft exists until "Passt so" or "Später weitermachen";
// that save creates the draft and ties the reading to it. Without a finished
// reading there is nothing to check: back to the start of a new event.
export default async function SuggestionsPage({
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

  if (!chosen) redirect("/organizer/events/new");

  const run = await loadOpenCaptureRun(await createClient(), chosen.id);

  if (!run || run.status !== "done" || !run.result) {
    redirect(`/organizer/events/new?profile=${chosen.id}`);
  }

  const basics = basicsSuggestion(run.result);

  // The format of the other source is shown by its name, not its key.
  const shown = (field: BasicsField | null, isFormat = false) =>
    field
      ? {
          source: field.source,
          other: field.other
            ? {
                source: field.other.source,
                value: isFormat
                  ? t(lang, FORMAT_ID[field.other.value as PrimaryFormat])
                  : field.other.value,
              }
            : null,
        }
      : null;

  return (
    <EventStepScreen
      lang={lang}
      step="basics"
      eventId={null}
      profileId={chosen.id}
      backHref="/organizer"
      initial={{
        title: basics.title?.value ?? "",
        format: basics.format?.value ?? "",
      }}
      capture={{
        runId: run.id,
        variant: run.variant,
        title: shown(basics.title),
        format: shown(basics.format, true),
        side: (
          <SourceColumn
            lang={lang}
            flyers={run.flyers}
            text={run.sourceText}
            viewBase={`/organizer/events/new/flyer?profile=${chosen.id}&back=${encodeURIComponent(
              `/organizer/events/new/suggestions?profile=${chosen.id}`,
            )}`}
          />
        ),
      }}
    />
  );
}
