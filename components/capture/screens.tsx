import { SubmitButton } from "@/components/capture/submit-button";
import { LongWaitScope } from "@/components/ui/long-wait-hint";
import { ReadingRefresh } from "@/components/capture/reading-refresh";
import { StepShell } from "@/components/profile/step-shell";
import { LinkButton, Spinner, buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Pill } from "@/components/ui/pill";
import { SourceColumn } from "@/components/capture/source-cards";
import type { OpenCaptureRun } from "@/lib/capture/load";
import { buildResultRows } from "@/lib/capture/result";
import { t, type Lang, type MessageId } from "@/lib/i18n";

import {
  abortToManual,
  restartInput,
  retryCapture,
} from "@/app/(organizer)/organizer/events/new/actions";

// Screens of the capture start and reading (Figma EVT-00a, 00a2, 00d, 00d2,
// 00e, 00f). The input form (EVT-00b to 00j) is a client component of its own.
// All copy is catalog text (Z37, Z38, Z39). The progress bar belongs to the
// first event only (EVT-00a2: "weitere Events" have none).

const NEW = "/organizer/events/new";

function variantId<P extends string>(prefix: P, run: OpenCaptureRun) {
  return `${prefix}.${run.variant}` as MessageId;
}

export function CaptureStartScreen({
  lang,
  profileId,
  first,
}: {
  lang: Lang;
  profileId: string;
  first: boolean;
}) {
  const cardClass =
    "bg-background border-border flex min-w-0 flex-1 flex-col gap-4 rounded-xl border p-6";

  return (
    <StepShell
      lang={lang}
      backHref="/organizer"
      eyebrow={t(
        lang,
        first ? "Z39.start.eyebrow.first" : "Z39.start.eyebrow.more",
      )}
      title={t(lang, first ? "Z39.start.title.first" : "Z39.start.title.more")}
      lead={t(lang, "Z39.start.lead")}
      wide
      wideProgress
      current={1}
      progress={first}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-stretch md:gap-6">
          <section className={cardClass}>
            <span className="bg-brand-iris w-fit rounded-full px-3 py-1.5 text-sm leading-5 font-medium text-white">
              {t(lang, "Z39.start.material.pill")}
            </span>
            <h2 className="text-2xl leading-[30px] font-medium">
              {t(lang, "Z39.start.material.title")}
            </h2>
            <p className="text-muted-foreground text-base leading-6">
              {t(lang, "Z39.start.material.text")}
            </p>
            <LinkButton
              href={`${NEW}/material?profile=${profileId}`}
              variant="primaryLg"
              className="w-full"
            >
              {t(lang, "Z39.start.material.action")}
            </LinkButton>
          </section>
          <section className={cardClass}>
            <h2 className="text-2xl leading-[30px] font-medium">
              {t(lang, "Z39.start.manual.title")}
            </h2>
            <p className="text-muted-foreground text-base leading-6">
              {t(lang, "Z39.start.manual.text")}
            </p>
            <LinkButton
              href={`${NEW}/manual?profile=${profileId}`}
              variant="outline"
              className="w-full"
            >
              {t(lang, "Z39.start.manual.action")}
            </LinkButton>
          </section>
        </div>
        <div className="flex">
          <LinkButton href="/organizer" variant="ghostLg">
            {t(lang, "Z39.start.later")}
          </LinkButton>
        </div>
      </div>
    </StepShell>
  );
}

// Form with one button that posts to one of the abort/retry actions. The run
// and the profile travel as hidden fields; the action checks both again.
function RunForm({
  action,
  run,
  profileId,
  label,
  pendingLabel,
  variant,
}: {
  action: (formData: FormData) => Promise<void>;
  run: OpenCaptureRun;
  profileId: string;
  label: string;
  pendingLabel: string;
  variant: "primaryLg" | "ghostLg";
}) {
  return (
    <form action={action}>
      <input type="hidden" name="runId" value={run.id} />
      <input type="hidden" name="profileId" value={profileId} />
      <SubmitButton
        label={label}
        pendingLabel={pendingLabel}
        variant={variant}
        className="w-full md:w-auto"
      />
    </form>
  );
}

function ManualForm({
  lang,
  run,
  profileId,
  variant = "ghostLg",
}: {
  lang: Lang;
  run: OpenCaptureRun;
  profileId: string;
  variant?: "primaryLg" | "ghostLg";
}) {
  return (
    <RunForm
      action={abortToManual}
      run={run}
      profileId={profileId}
      label={t(lang, "Z37.homestate.read.failed.manual")}
      pendingLabel={t(lang, "Z38.capture.manual.pending")}
      variant={variant}
    />
  );
}

// EVT-00d and EVT-00d2: the reading runs. The page refreshes by itself and
// changes to the result, "nothing found" or "failed" when the run ends.
export function CaptureReadingScreen({
  lang,
  profileId,
  first,
  run,
  slow,
}: {
  lang: Lang;
  profileId: string;
  first: boolean;
  run: OpenCaptureRun;
  slow: boolean;
}) {
  return (
    <StepShell
      lang={lang}
      backHref="/organizer"
      eyebrow={t(lang, variantId("Z37.read.eyebrow", run))}
      title={t(lang, variantId("Z37.read.title", run))}
      lead={t(lang, "Z39.read.lead")}
      current={1}
      progress={first}
    >
      <ReadingRefresh />
      {slow ? (
        <Notice tone="warning" title={t(lang, "Z39.read.slow.title")}>
          {t(lang, variantId("Z37.read.slow.line", run))}
        </Notice>
      ) : (
        <Notice tone="info" title={t(lang, "Z39.read.notice.title")}>
          {t(lang, "Z39.read.notice.line")}
        </Notice>
      )}
      <div className="flex flex-col gap-6">
        <p
          role="status"
          className="text-muted-foreground flex items-center gap-3 text-sm leading-5"
        >
          <Spinner />
          {t(
            lang,
            variantId(
              slow ? "Z37.read.slow.progress" : "Z37.read.progress",
              run,
            ),
          )}
        </p>
        <p className="text-muted-foreground text-sm leading-5">
          {t(lang, "Z37.read.manual.hint")}
        </p>
      </div>
      <LongWaitScope text={t(lang, "Z38.longwait.line")}>
        <div className="flex">
          <ManualForm lang={lang} run={run} profileId={profileId} />
        </div>
      </LongWaitScope>
    </StepShell>
  );
}

// The saved material on EVT-00e and 00f: a card per flyer (thumbnail, file
// name, "View") and the text, read only.
function MaterialCards({ lang, run }: { lang: Lang; run: OpenCaptureRun }) {
  return (
    <div className="flex flex-col gap-6">
      {run.flyers.map((flyer) => (
        <div
          key={flyer.assetId}
          className="border-border flex flex-col gap-3 rounded-md border p-4"
        >
          {flyer.url ? (
            <div className="size-[200px] max-w-full overflow-hidden rounded">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={flyer.url}
                alt=""
                draggable={false}
                className="size-full object-cover"
              />
            </div>
          ) : null}
          {flyer.fileName ? (
            <p className="text-sm leading-5 font-medium break-all">
              {flyer.fileName}
            </p>
          ) : null}
          {flyer.url ? (
            <div className="flex">
              <a
                href={flyer.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground border-border-strong focus-visible:outline-ring inline-flex min-h-11 items-center justify-center rounded-lg border bg-[var(--paper)] px-6 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {t(lang, "Z39.material.view")}
              </a>
            </div>
          ) : null}
        </div>
      ))}
      {run.sourceText ? (
        <div className="flex flex-col gap-2">
          <label
            htmlFor="capture-text"
            className="text-sm leading-5 font-medium"
          >
            {t(lang, "Z37.side.title.text")}
          </label>
          <textarea
            id="capture-text"
            readOnly
            rows={4}
            value={run.sourceText}
            className="border-border-strong text-muted-foreground block max-h-64 min-h-[104px] w-full resize-none rounded-lg border bg-transparent px-3 py-2 text-base opacity-70"
          />
        </div>
      ) : null}
    </div>
  );
}

// EVT-00e: the reading did not work. The material is kept.
export function CaptureFailedScreen({
  lang,
  profileId,
  first,
  run,
}: {
  lang: Lang;
  profileId: string;
  first: boolean;
  run: OpenCaptureRun;
}) {
  return (
    <StepShell
      lang={lang}
      backHref="/organizer"
      eyebrow={t(lang, variantId("Z37.read.eyebrow", run))}
      title={t(lang, "Z39.read.failed.title")}
      lead={t(lang, variantId("Z37.read.unavailable", run))}
      current={1}
      progress={first}
    >
      <Notice tone="error" title={t(lang, "Z39.read.failed.notice.title")}>
        {t(lang, "Z39.read.failed.notice.line")}
      </Notice>
      <MaterialCards lang={lang} run={run} />
      <LongWaitScope text={t(lang, "Z38.longwait.line")}>
        <div className="flex flex-col gap-3 md:flex-row md:items-start">
          <RunForm
            action={retryCapture}
            run={run}
            profileId={profileId}
            label={t(lang, "Z37.homestate.read.failed.retry")}
            pendingLabel={t(lang, "Z38.capture.retry.pending")}
            variant="primaryLg"
          />
          <ManualForm lang={lang} run={run} profileId={profileId} />
        </div>
      </LongWaitScope>
    </StepShell>
  );
}

// EVT-00f: the service read the material and found no event details.
export function CaptureEmptyScreen({
  lang,
  profileId,
  first,
  run,
}: {
  lang: Lang;
  profileId: string;
  first: boolean;
  run: OpenCaptureRun;
}) {
  return (
    <StepShell
      lang={lang}
      backHref="/organizer"
      eyebrow={t(lang, variantId("Z37.read.eyebrow", run))}
      title={t(lang, "Z39.read.empty.title")}
      lead={t(lang, variantId("Z37.read.empty", run))}
      current={1}
      progress={first}
    >
      <Notice tone="warning" title={t(lang, "Z39.read.empty.notice.title")}>
        {t(lang, "Z39.read.empty.notice.line")}
      </Notice>
      <MaterialCards lang={lang} run={run} />
      <LongWaitScope text={t(lang, "Z38.longwait.line")}>
        <div className="flex flex-col gap-3 md:flex-row md:items-start">
          <RunForm
            action={restartInput}
            run={run}
            profileId={profileId}
            label={t(lang, "Z39.read.empty.restart")}
            pendingLabel={t(lang, "Z38.capture.restart.pending")}
            variant="primaryLg"
          />
          <ManualForm lang={lang} run={run} profileId={profileId} />
        </div>
      </LongWaitScope>
    </StepShell>
  );
}

// EVT-00g, 00g2, 00h: what the reading found. Everything is a suggestion; the
// organizer checks it step by step, and only "Passt so" in a step saves a value
// (Z37.result.*). The flyer or text stands beside the list.
export function CaptureResultScreen({
  lang,
  profileId,
  first,
  run,
}: {
  lang: Lang;
  profileId: string;
  first: boolean;
  run: OpenCaptureRun;
}) {
  // A finished run without a usable result cannot be shown as suggestions. It
  // is treated like "nothing found": the way to new material or by hand stays.
  if (!run.result) {
    return (
      <CaptureEmptyScreen
        lang={lang}
        profileId={profileId}
        first={first}
        run={run}
      />
    );
  }

  const { rows, conflicts } = buildResultRows(lang, run.result);

  return (
    <StepShell
      lang={lang}
      backHref="/organizer"
      eyebrow={t(lang, variantId("Z37.result.eyebrow", run))}
      title={t(lang, "Z37.result.title")}
      lead={t(lang, "Z37.result.lead")}
      current={1}
      progress={first}
      side={
        <SourceColumn
          lang={lang}
          flyers={run.flyers}
          text={run.sourceText}
          openTab
          viewBase={`${NEW}/flyer?profile=${profileId}`}
        />
      }
      notice={
        conflicts > 0 ? (
          <Notice
            tone="warning"
            title={
              conflicts === 1
                ? t(lang, "Z37.result.conflict.one")
                : t(lang, "Z37.result.conflict.many", { n: conflicts })
            }
          >
            {t(lang, "Z37.result.conflict.line")}
          </Notice>
        ) : null
      }
    >
      <section className="bg-card border-border rounded-xl border px-6">
        <ul>
          {rows.map((row) => (
            <li
              key={row.key}
              className="border-border flex flex-col gap-1.5 border-t py-4 first:border-t-0"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-muted-foreground text-base leading-6 font-medium">
                  {row.label}
                </h2>
                <Pill tone={PILL_TONE[row.pill]} dot={false}>
                  {row.pillLabel}
                </Pill>
              </div>
              {row.lines.map((line, index) => (
                <p
                  key={index}
                  className={`text-base leading-6 break-words ${row.pill === "missing" ? "text-muted-foreground" : "text-foreground"}`}
                >
                  {line}
                </p>
              ))}
            </li>
          ))}
        </ul>
      </section>
      <LongWaitScope text={t(lang, "Z38.longwait.line")}>
        <div className="flex flex-col gap-3 md:flex-row md:items-start">
          <LinkButton
            href={`${NEW}/suggestions?profile=${profileId}`}
            variant="primaryLg"
            className="w-full md:w-auto"
          >
            {t(lang, "Z37.result.action.review")}
          </LinkButton>
          <RunForm
            action={restartInput}
            run={run}
            profileId={profileId}
            label={t(lang, "Z37.result.action.change")}
            pendingLabel={t(lang, "Z38.capture.restart.pending")}
            variant="ghostLg"
          />
        </div>
      </LongWaitScope>
    </StepShell>
  );
}

const PILL_TONE = {
  suggestion: "info",
  check: "warning",
  missing: "neutral",
} as const;

// EVT-00k: one flyer, large (the way from the banner on a small screen). It
// is the original, so the organizer can check the reading against it.
export function CaptureFlyerViewScreen({
  lang,
  closeHref,
  flyer,
}: {
  lang: Lang;
  // The screen the flyer was opened from.
  closeHref: string;
  flyer: OpenCaptureRun["flyers"][number];
}) {
  return (
    <StepShell
      lang={lang}
      backHref={closeHref}
      back={false}
      eyebrow={t(lang, "Z37.side.view.eyebrow")}
      title={t(lang, "Z37.side.title.flyer")}
      lead={flyer.fileName ?? undefined}
      progress={false}
    >
      {flyer.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={flyer.url}
          alt=""
          draggable={false}
          className="w-full rounded-lg object-contain"
        />
      ) : null}
      <p className="text-muted-foreground text-base leading-6 md:hidden">
        {t(lang, "Z37.side.zoomHint")}
      </p>
      <div className="flex flex-col gap-3 md:flex-row">
        <LinkButton
          href={closeHref}
          variant="primaryLg"
          className="w-full md:w-auto"
        >
          {t(lang, "Z37.side.close")}
        </LinkButton>
        {flyer.url ? (
          <a
            href={flyer.url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass("ghostLg", "w-full md:w-auto")}
          >
            {t(lang, "Z37.side.openTab")}
          </a>
        ) : null}
      </div>
    </StepShell>
  );
}
