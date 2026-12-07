import { redirect } from "next/navigation";

import { CaptureInputForm } from "@/components/capture/input-form";
import { StepShell } from "@/components/profile/step-shell";
import { requireOwner } from "@/lib/auth/server";
import { isFirstEvent } from "@/lib/capture/first-event";
import { loadOpenCaptureRun } from "@/lib/capture/load";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Flyer or text input (Figma EVT-00b to 00j). With an open reading there is
// nothing to enter: the start page shows it.
export default async function MaterialPage({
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

  const supabase = await createClient();
  const [run, first] = await Promise.all([
    loadOpenCaptureRun(supabase, chosen.id),
    isFirstEvent(chosen.id, "/organizer/events/new"),
  ]);

  if (run) {
    redirect(`/organizer/events/new?profile=${chosen.id}`);
  }

  return (
    <StepShell
      lang={lang}
      backHref={`/organizer/events/new?profile=${chosen.id}`}
      eyebrow={t(lang, "Z39.input.eyebrow")}
      title={t(lang, "Z39.input.title")}
      lead={t(lang, "Z39.input.lead")}
      current={1}
      progress={first}
    >
      <CaptureInputForm
        lang={lang}
        profileId={chosen.id}
        manualHref={`/organizer/events/new/manual?profile=${chosen.id}`}
      />
    </StepShell>
  );
}
