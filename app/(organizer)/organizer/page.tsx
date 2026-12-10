import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ReadingRefresh } from "@/components/capture/reading-refresh";
import { AreaCard, ProfileCard } from "@/components/home/profile-card";
import type { ProfileHomeData } from "@/components/home/profile-card";
import { PreparedProfileScreen } from "@/components/home/prepared-profile";
import { AuthShell } from "@/components/layout/auth-shell";
import { claimPreparedProfiles } from "@/lib/auth/claim";
import { requireAccess } from "@/lib/auth/server";
import { CONTACT_EMAIL } from "@/lib/contact";
import { loadCaptureSummaries } from "@/lib/capture/load";
import { captureHome, isReading } from "@/lib/domain/capture";
import type { FirstEventState } from "@/lib/domain/home-state";
import { loadOwnerEvents } from "@/lib/event/load";
import { loadPublicationView } from "@/lib/event/publication";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { loadOwnerProfileView } from "@/lib/profile/load";
import { loadPreparedProfile } from "@/lib/profile/prepared";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    title: `${t(lang, "Z22.home.title")} – DISKOE`,
    robots: { index: false, follow: false },
  };
}

// Start page of the organizer (Figma ORG-100 and ORG-103a to g). Profiles are
// provisioned by the founder; there is deliberately no "create profile" action
// before wave 2.
export default async function OrganizerHome() {
  const access = await requireAccess("/organizer");
  const lang = await getLang();

  if (access.kind === "no_assignment") {
    // A profile assigned after the last sign-in is taken over now (the
    // takeover otherwise happens at the sign-in itself). It needs the
    // confirmed address, which the database reads itself.
    if ((await claimPreparedProfiles(await createClient())) > 0) {
      redirect("/organizer");
    }

    const heading = (
      <>
        <div className="flex flex-col gap-3">
          <p className="text-brand-iris text-[13px] leading-4 font-medium tracking-[0.08em] uppercase">
            {t(lang, "Z22.noProfile.eyebrow")}
          </p>
          <h1 className="text-foreground text-2xl leading-[30px] font-medium md:text-[32px] md:leading-[38px] md:font-bold">
            {t(lang, "Z22.noProfile.title")}
          </h1>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground text-base leading-6">
            {t(lang, "Z22.noProfile.lead")}
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="focus-visible:outline-ring w-fit text-base leading-6 font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {CONTACT_EMAIL}
          </a>
        </div>
      </>
    );

    // The founder has no profile of their own: the layout frames the page
    // with the header that carries the review link.
    return access.isFounder ? (
      <main className="mx-auto flex w-full max-w-[560px] flex-col gap-8 px-6 py-12">
        {heading}
      </main>
    ) : (
      <AuthShell lang={lang} step={2} signedIn>
        {heading}
      </AuthShell>
    );
  }

  const supabase = await createClient();

  // A prepared profile that waits for "Profil prüfen und ergänzen" comes
  // first (Figma ORG-102); the normal start page follows once it is accepted.
  const prepared = await loadPreparedProfile(
    supabase,
    access.profiles.map((profile) => profile.id),
  );

  if (prepared) {
    return <PreparedProfileScreen lang={lang} prepared={prepared} />;
  }

  const [views, allEvents, captures] = await Promise.all([
    Promise.all(
      access.profiles.map((profile) =>
        loadOwnerProfileView(profile.id, "/organizer"),
      ),
    ),
    loadOwnerEvents(access.profiles.map((p) => p.id)),
    loadCaptureSummaries(
      supabase,
      access.profiles.map((p) => p.id),
    ),
  ]);
  const now = Date.now();
  // The list is newest first; the first event of a profile is its oldest.
  const oldestFirst = [...allEvents].reverse();

  const data: ProfileHomeData[] = await Promise.all(
    views.map(async (view) => {
      const events = oldestFirst
        .filter((event) => event.organizerId === view.profile.id)
        .map(({ id, title, published }) => ({ id, title, published }));
      let firstEvent: FirstEventState = "none";

      // Before the first publication the state of the first event decides
      // between "create the event" (103b) and "submit" (103c).
      if (!view.live && view.status === "ready" && events.length > 0) {
        const publication = await loadPublicationView(
          events[0].id,
          "/organizer",
        );
        firstEvent = publication.status === "ready" ? "ready" : "incomplete";
      }

      const run = captures.get(view.profile.id);

      return {
        view,
        events,
        firstEvent,
        capture: run
          ? {
              state: captureHome(run.status, run.createdAt, now),
              runId: run.id,
              empty: run.status === "empty",
            }
          : null,
      };
    }),
  );

  return (
    <main
      data-surface="accent"
      className="mx-auto flex w-full max-w-[1128px] flex-col gap-10 px-4 pt-6 pb-6 md:gap-8 md:px-12 md:py-8"
    >
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold md:text-[32px] md:leading-[38px]">
          {t(lang, data.length > 1 ? "Z22.home.titleMany" : "Z22.home.title")}
        </h1>
        <p className="text-muted-foreground text-base leading-6">
          {t(lang, "Z22.home.lead")}
        </p>
      </header>

      {[...captures.values()].some((run) => isReading(run.status)) ? (
        <ReadingRefresh />
      ) : null}

      <ul className="flex flex-col gap-8">
        {data.map((item) => (
          <li key={item.view.profile.id} className="flex flex-col gap-6">
            <ul>
              <ProfileCard lang={lang} data={item} />
            </ul>
            <AreaCard lang={lang} data={item} eventsHref="/organizer/events" />
          </li>
        ))}
      </ul>
    </main>
  );
}
