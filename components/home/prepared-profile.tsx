import { CONTACT_EMAIL } from "@/lib/contact";
import { t, type Lang } from "@/lib/i18n";
import { notMineMailto, type PreparedProfile } from "@/lib/profile/prepared";
import { initials } from "@/lib/text/initials";

import { PreparedActions } from "./prepared-actions";

// "Das haben wir für dich vorbereitet" (Figma ORG-102, desktop and mobile).
// Shown instead of the start page while a prepared profile waits for the
// owner. Everything on the card is a suggestion; the profile has no image
// (initials, like the Figma frame) and nothing is public.
export function PreparedProfileScreen({
  lang,
  prepared,
}: {
  lang: Lang;
  prepared: PreparedProfile;
}) {
  return (
    <main
      data-surface="accent"
      className="mx-auto flex w-full max-w-[1128px] flex-col gap-8 px-6 pt-6 pb-10 md:px-12 md:pt-8 md:pb-8"
    >
      <header className="flex flex-col gap-3">
        {/* The Figma status has the colour of the page as its fill, so on the
            grey start surface it reads as a dot and a line of text. */}
        <p className="bg-accent inline-flex min-h-8 w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm leading-5 font-medium">
          <span
            aria-hidden="true"
            className="bg-foreground size-2 shrink-0 rounded-full"
          />
          {t(lang, "Z40.takeover.status")}
        </p>
        <h1 className="text-2xl leading-[30px] font-medium md:text-[32px] md:leading-[38px] md:font-bold">
          {t(lang, "Z40.takeover.title")}
        </h1>
        <p className="text-muted-foreground max-w-[680px] text-base leading-6">
          {t(lang, "Z40.takeover.lead")}
        </p>
      </header>

      <section className="bg-card border-border flex flex-col gap-6 rounded-xl border p-6 md:flex-row md:gap-8 md:p-8">
        <div className="flex flex-col gap-4 md:w-[280px] md:shrink-0">
          <span
            aria-hidden="true"
            className="bg-brand-iris text-primary-foreground flex size-14 items-center justify-center rounded-lg text-base font-medium"
          >
            {initials(prepared.name)}
          </span>
          <p className="text-2xl leading-[30px]">{prepared.name}</p>
          <div>
            <span className="bg-brand-iris text-primary-foreground inline-flex min-h-8 items-center rounded-full px-3 py-1.5 text-sm leading-5 font-medium">
              {t(lang, "Z40.takeover.pill")}
            </span>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="bg-border h-px md:h-auto md:w-px md:shrink-0"
        />
        <dl className="flex min-w-0 flex-1 flex-col gap-6">
          {prepared.shortIntro ? (
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground text-sm leading-5">
                {t(lang, "Z40.takeover.intro.label")}
              </dt>
              <dd className="text-2xl leading-[30px]">{prepared.shortIntro}</dd>
            </div>
          ) : null}
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground text-sm leading-5">
              {t(lang, "Z40.takeover.source.label")}
            </dt>
            <dd className="text-base leading-6">
              {t(lang, "Z40.takeover.source.value")}
            </dd>
          </div>
        </dl>
      </section>

      <p className="text-muted-foreground text-sm leading-5">
        {t(lang, "Z40.takeover.notYours")}
      </p>

      <PreparedActions
        lang={lang}
        profileId={prepared.profileId}
        notMineHref={notMineMailto(
          CONTACT_EMAIL,
          t(lang, "Z40.takeover.notMine.subject", { name: prepared.name }),
        )}
      />
    </main>
  );
}
