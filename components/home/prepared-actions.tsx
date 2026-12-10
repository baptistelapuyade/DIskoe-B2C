"use client";

import { useActionState } from "react";

import {
  acceptPreparedProfile,
  type AcceptState,
} from "@/app/(organizer)/organizer/prepared/actions";
import { Button, buttonClass } from "@/components/ui/button";
import { LongWaitHint } from "@/components/ui/long-wait-hint";
import { Notice } from "@/components/ui/notice";
import { t, type Lang } from "@/lib/i18n";

const initial: AcceptState = { status: "idle" };

// The two buttons of ORG-102 with the loading state of the main button
// (UX-27) and the error that stays above them (the profile stays prepared and
// unchanged). "Das ist nicht mein Projekt" is a mail link until ORG-102a
// exists (Founder, 10.12.2026).
export function PreparedActions({
  lang,
  profileId,
  notMineHref,
}: {
  lang: Lang;
  profileId: string;
  notMineHref: string;
}) {
  const [state, action, pending] = useActionState(
    acceptPreparedProfile,
    initial,
  );

  return (
    <div className="flex flex-col gap-4">
      {state.status === "failed" ? (
        <Notice tone="error" title={t(lang, "Z40.takeover.failed.title")}>
          {t(lang, "Z40.takeover.failed.line")}
        </Notice>
      ) : null}
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-start">
        <form action={action} className="md:w-auto">
          <input type="hidden" name="profileId" value={profileId} />
          <Button
            type="submit"
            variant="primaryLg"
            loading={pending}
            className="w-full md:w-auto"
          >
            {pending
              ? t(lang, "Z40.takeover.accept.pending")
              : t(lang, "Z40.takeover.accept")}
          </Button>
        </form>
        <a
          href={notMineHref}
          className={buttonClass("secondary", "w-full md:w-auto")}
        >
          {t(lang, "Z40.takeover.notMine")}
        </a>
      </div>
      <LongWaitHint active={pending} text={t(lang, "Z38.longwait.line")} />
    </div>
  );
}
