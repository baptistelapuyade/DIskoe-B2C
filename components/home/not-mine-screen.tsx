"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";

import {
  declinePreparedProfile,
  type DeclineState,
} from "@/app/(organizer)/organizer/prepared/actions";
import { Button, buttonClass } from "@/components/ui/button";
import { LongWaitHint } from "@/components/ui/long-wait-hint";
import { Notice } from "@/components/ui/notice";
import { t, type Lang } from "@/lib/i18n";

const initial: DeclineState = { status: "idle" };

// "Das ist nicht dein Projekt?" (Figma ORG-102a, 102b and 102c, desktop and
// mobile). One page: the confirmation, the error above the buttons, and after
// the answer the thanks. The page is a screen, not a dialog (Figma note).
// Spacing from the frames: 16 px above the heading on mobile (32 on desktop),
// 40 px (desktop 32 px) between the blocks, buttons 16 px apart (desktop 12).
export function NotMineScreen({
  lang,
  profileId,
  name,
}: {
  lang: Lang;
  profileId: string;
  name: string;
}) {
  const [state, action, pending] = useActionState(
    declinePreparedProfile,
    initial,
  );
  const doneHeading = useRef<HTMLHeadingElement>(null);
  const done = state.status === "done";

  // The button that was pressed is gone after the answer: focus moves to the
  // new heading so that a screen reader announces the thanks.
  useEffect(() => {
    if (done) doneHeading.current?.focus();
  }, [done]);

  if (state.status === "done") {
    // The profile is no longer the person's: the name comes from the answer.
    return (
      <main
        data-surface="accent"
        className="mx-auto flex w-full max-w-[1128px] flex-col gap-10 px-6 pt-4 pb-10 md:gap-8 md:px-12 md:pt-8 md:pb-8"
      >
        <header className="flex flex-col gap-3">
          <h1
            ref={doneHeading}
            tabIndex={-1}
            className="text-2xl leading-[30px] font-medium md:text-[32px] md:leading-[38px] md:font-bold"
          >
            {t(lang, "Z40.notMine.done.title")}
          </h1>
          <p className="text-muted-foreground max-w-[680px] text-base leading-6">
            {t(lang, "Z40.notMine.done.lead", { name: state.name || name })}
          </p>
        </header>
        <div>
          <Link
            href="/organizer"
            className={buttonClass("primaryLg", "w-full md:w-auto")}
          >
            {t(lang, "Z40.notMine.done.create")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main
      data-surface="accent"
      className="mx-auto flex w-full max-w-[1128px] flex-col gap-10 px-6 pt-4 pb-10 md:gap-8 md:px-12 md:pt-8 md:pb-8"
    >
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl leading-[30px] font-medium md:text-[32px] md:leading-[38px] md:font-bold">
          {t(lang, "Z40.notMine.title")}
        </h1>
        <p className="text-muted-foreground max-w-[680px] text-base leading-6">
          {t(lang, "Z40.notMine.lead", { name })}
        </p>
      </header>

      <div className="flex flex-col gap-10 md:gap-8">
        {state.status === "failed" ? (
          <Notice tone="error" title={t(lang, "Z40.notMine.failed.title")}>
            {t(lang, "Z40.notMine.failed.line")}
          </Notice>
        ) : null}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start md:gap-3">
            <form action={action} className="md:w-auto">
              <input type="hidden" name="profileId" value={profileId} />
              <Button
                type="submit"
                variant="primaryLg"
                loading={pending}
                className="w-full md:w-auto"
              >
                {pending
                  ? t(lang, "Z40.notMine.confirm.pending")
                  : state.status === "failed"
                    ? t(lang, "Z40.notMine.retry")
                    : t(lang, "Z40.notMine.confirm")}
              </Button>
            </form>
            <Link
              href="/organizer"
              className={buttonClass("secondary", "w-full md:w-auto")}
            >
              {t(lang, "Z40.notMine.back")}
            </Link>
          </div>
          <LongWaitHint active={pending} text={t(lang, "Z38.longwait.line")} />
        </div>
      </div>
    </main>
  );
}
