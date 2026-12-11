"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button, LinkButton } from "@/components/ui/button";
import { Field, controlClassLg } from "@/components/ui/field";
import { LongWaitHint } from "@/components/ui/long-wait-hint";
import { Notice } from "@/components/ui/notice";
import { megabytes } from "@/components/profile/upload-notice";
import {
  CAPTURE_LIMITS,
  hasCaptureInput,
  textCounterVisible,
  textTooLong,
} from "@/lib/domain/capture";
import { LIMITS } from "@/lib/domain/profile-publication";
import { t, type Lang } from "@/lib/i18n";

import {
  removeCaptureFlyer,
  startCaptureRun,
  uploadCaptureFlyer,
} from "@/app/(organizer)/organizer/events/new/actions";

// Input of the capture (Figma EVT-00b, 00b2, 00c, 00i, 00i2, 00j): up to three
// flyer images and a text, at least one of the two. A chosen image is checked
// here and uploaded at once, without a crop (the flyer is read whole). The
// run starts with "Flyer oder Text auslesen". All copy is catalog text.

const ACCEPT = "image/jpeg,image/png,image/webp";

type Item = {
  key: string;
  assetId: string;
  fileName: string;
  previewUrl: string;
};

type Problem =
  | { kind: "format" | "failed" | "max"; name: string }
  | { kind: "tooBig"; name: string; bytes: number }
  | { kind: "missing" }
  | { kind: "startFailed" };

export function CaptureInputForm({
  lang,
  profileId,
  manualHref,
}: {
  lang: Lang;
  profileId: string;
  manualHref: string;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [uploading, startUpload] = useTransition();
  const [starting, startRun] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  // The card whose image is replaced; null adds a new one.
  const target = useRef<string | null>(null);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    const created = urls.current;
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const busy = uploading || starting;
  const length = text.trim().length;
  const tooLong = textTooLong(length);

  function pick(forKey: string | null) {
    target.current = forKey;
    if (inputRef.current) {
      // Adding may take several files at once (the rest beyond the limit is
      // refused with a notice, EVT-00j); replacing takes exactly one.
      inputRef.current.multiple = forKey === null;
      inputRef.current.click();
    }
  }

  function choose(files: File[]) {
    if (files.length === 0) return;

    const replacing = target.current;
    const room = replacing
      ? 1
      : Math.max(CAPTURE_LIMITS.images - items.length, 0);
    const taken = files.slice(0, room);
    const overflow = !replacing && files.length > taken.length;

    // Checked here before anything is sent; the first problem is the one shown.
    let first: Problem | null = null;
    const valid: File[] = [];

    for (const file of taken) {
      if (!ACCEPT.split(",").includes(file.type)) {
        first ??= { kind: "format", name: file.name };
      } else if (file.size > LIMITS.imageBytes) {
        first ??= { kind: "tooBig", name: file.name, bytes: file.size };
      } else {
        valid.push(file);
      }
    }

    const maxProblem: Problem | null = overflow
      ? { kind: "max", name: files[taken.length].name }
      : null;

    setProblem(null);

    if (valid.length === 0) {
      setProblem(first ?? maxProblem);
      return;
    }

    startUpload(async () => {
      for (const file of valid) {
        const data = new FormData();
        data.set("image", file);

        const result = await uploadCaptureFlyer(profileId, data);

        if (result.status === "error") {
          first ??=
            result.code === "tooBig"
              ? {
                  kind: "tooBig",
                  name: file.name,
                  bytes: result.bytes ?? file.size,
                }
              : { kind: result.code, name: file.name };
          continue;
        }

        const previewUrl = URL.createObjectURL(file);
        urls.current.push(previewUrl);
        const item: Item = {
          key: crypto.randomUUID(),
          assetId: result.assetId,
          fileName: result.fileName ?? file.name,
          previewUrl,
        };

        setItems((current) => {
          if (replacing) {
            const old = current.find((entry) => entry.key === replacing);
            if (old) void removeCaptureFlyer(old.assetId);
            return current.map((entry) =>
              entry.key === replacing ? item : entry,
            );
          }
          return [...current, item];
        });
      }

      setProblem(first ?? maxProblem);
    });
  }

  function remove(key: string) {
    const old = items.find((entry) => entry.key === key);
    if (old) void removeCaptureFlyer(old.assetId);
    setItems((current) => current.filter((entry) => entry.key !== key));
    setProblem(null);
  }

  function submit() {
    if (!hasCaptureInput(items.length, text)) {
      setProblem({ kind: "missing" });
      return;
    }
    if (tooLong) return;

    setProblem(null);
    startRun(async () => {
      const result = await startCaptureRun({
        profileId,
        assetIds: items.map((item) => item.assetId),
        text,
      });

      // A started run redirects; only errors come back here.
      if (result.code === "missing") setProblem({ kind: "missing" });
      else if (result.code !== "textTooLong")
        setProblem({ kind: "startFailed" });
    });
  }

  const notice = (() => {
    switch (problem?.kind) {
      case "missing":
        return (
          <Notice tone="warning" title={t(lang, "Z39.input.missing.title")}>
            {t(lang, "Z39.input.missing.line")}
          </Notice>
        );
      case "format":
        return (
          <Notice tone="error" title={t(lang, "Z23.upload.format.title")}>
            {t(lang, "Z39.upload.named", {
              name: problem.name,
              line: t(lang, "Z23.upload.format.line"),
            })}
          </Notice>
        );
      case "tooBig":
        return (
          <Notice tone="error" title={t(lang, "Z23.upload.tooBig.title")}>
            {t(lang, "Z39.upload.named", {
              name: problem.name,
              line: t(lang, "Z23.upload.tooBig.line", {
                limit: megabytes(lang, LIMITS.imageBytes),
                size: megabytes(lang, problem.bytes),
              }),
            })}
          </Notice>
        );
      case "max":
        return (
          <Notice tone="warning" title={t(lang, "Z39.upload.max.title")}>
            {t(lang, "Z39.upload.max.line")}
          </Notice>
        );
      case "failed":
        return (
          <Notice tone="error" title={t(lang, "Z39.upload.failed.title")}>
            {t(lang, "Z39.upload.failed.line")}
          </Notice>
        );
      case "startFailed":
        return (
          <Notice tone="error" title={t(lang, "Z39.input.failed.title")}>
            {t(lang, "Z39.input.failed.line")}
          </Notice>
        );
      default:
        return null;
    }
  })();

  const chooseLabel = (pending: boolean) =>
    pending ? t(lang, "Z38.upload.pending") : t(lang, "Z23.upload.choose");

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPT}
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(event) => {
        choose(Array.from(event.target.files ?? []));
        // The same file can be chosen again after an error.
        event.target.value = "";
      }}
    />
  );

  return (
    <form
      className="flex flex-col gap-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {notice}
      <div className="flex flex-col gap-6">
        {items.length === 0 ? (
          <div className="border-border flex flex-col gap-3 rounded-md border p-4">
            <p className="text-sm leading-5 font-medium">
              {t(lang, "Z39.input.flyer.label")}
            </p>
            <p className="text-muted-foreground text-xs leading-4">
              {t(lang, "Z39.input.flyer.hint")}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="ghostLg"
                onClick={() => pick(null)}
                loading={uploading}
                disabled={starting}
              >
                {chooseLabel(uploading)}
              </Button>
              {uploading ? null : (
                <span className="text-muted-foreground text-sm leading-5">
                  {t(lang, "Z23.upload.none")}
                </span>
              )}
            </div>
            <LongWaitHint
              active={uploading}
              text={t(lang, "Z38.longwait.line")}
            />
          </div>
        ) : (
          items.map((item) =>
            items.length === 1 ? (
              <div
                key={item.key}
                className="border-border flex flex-col gap-3 rounded-md border p-4"
              >
                <div className="size-[200px] max-w-full overflow-hidden rounded">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt=""
                    draggable={false}
                    className="size-full object-cover"
                  />
                </div>
                <p className="text-sm leading-5 font-medium break-all">
                  {item.fileName}
                </p>
                <p className="text-muted-foreground text-xs leading-4">
                  {t(lang, "Z23.upload.another")}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="ghostLg"
                    onClick={() => pick(item.key)}
                    disabled={busy}
                  >
                    {t(lang, "Z23.upload.choose")}
                  </Button>
                  <Button
                    variant="ghostLg"
                    onClick={() => remove(item.key)}
                    disabled={busy}
                  >
                    {t(lang, "Z39.input.remove")}
                  </Button>
                </div>
              </div>
            ) : (
              // Two or three images: the compact row (DISKOE / Image Row,
              // 72 px preview, 98 px high), EVT-00j.
              <div
                key={item.key}
                className="border-border flex items-start gap-4 rounded-md border p-3"
              >
                <div className="size-[72px] shrink-0 overflow-hidden rounded">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt=""
                    draggable={false}
                    className="size-full object-cover"
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <p className="text-sm leading-5 font-medium break-all">
                    {item.fileName}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      variant="ghostLg"
                      onClick={() => pick(item.key)}
                      disabled={busy}
                    >
                      {t(lang, "Z23.upload.choose")}
                    </Button>
                    <Button
                      variant="ghostLg"
                      onClick={() => remove(item.key)}
                      disabled={busy}
                    >
                      {t(lang, "Z39.input.remove")}
                    </Button>
                  </div>
                </div>
              </div>
            ),
          )
        )}
        {items.length > 0 ? (
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
            <Button
              variant="secondary"
              className="w-full shadow-sm md:w-auto"
              onClick={() => pick(null)}
              loading={uploading && target.current === null}
              disabled={starting || items.length >= CAPTURE_LIMITS.images}
            >
              {uploading && target.current === null
                ? t(lang, "Z38.upload.pending")
                : t(lang, "Z39.input.add")}
            </Button>
            <span className="text-muted-foreground text-sm leading-5">
              {t(lang, "Z39.input.count", { n: items.length })}
            </span>
          </div>
        ) : null}
        {items.length > 0 ? (
          <LongWaitHint
            active={uploading && target.current === null}
            text={t(lang, "Z38.longwait.line")}
          />
        ) : null}
        {fileInput}
      </div>
      <Field
        id="capture-text"
        label={t(lang, "Z39.input.text.label")}
        hint={t(lang, "Z39.input.text.hint")}
        error={tooLong ? t(lang, "Z37.text.tooLong") : undefined}
        large
      >
        {(props) => (
          <>
            <textarea
              {...props}
              name="text"
              rows={4}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                if (problem?.kind === "missing") setProblem(null);
              }}
              placeholder={t(lang, "Z39.input.text.placeholder")}
              className={`${controlClassLg} min-h-[104px]! py-2!`}
            />
            {textCounterVisible(length) ? (
              <p
                aria-live="polite"
                className={`text-sm leading-5 ${tooLong ? "text-error" : "text-muted-foreground"}`}
              >
                {t(lang, "Z39.input.text.count", {
                  n: length.toLocaleString(lang === "de" ? "de-DE" : "en-US"),
                  max: CAPTURE_LIMITS.textChars.toLocaleString(
                    lang === "de" ? "de-DE" : "en-US",
                  ),
                })}
              </p>
            ) : null}
          </>
        )}
      </Field>
      <p className="text-muted-foreground text-sm leading-5">
        {t(lang, "Z39.input.privacy")}{" "}
        {(() => {
          const [before, after] = t(lang, "Z39.input.privacy.more", {
            link: "\u0000",
          }).split("\u0000");

          return (
            <>
              {before}
              <Link href="/datenschutz" className="underline">
                {t(lang, "Z39.input.privacy.link")}
              </Link>
              {after}
            </>
          );
        })()}
      </p>
      <div className="flex flex-col gap-3 md:flex-row">
        <Button
          type="submit"
          variant="primaryLg"
          loading={starting}
          disabled={uploading}
          className="w-full md:w-auto"
        >
          {starting
            ? t(lang, "Z38.capture.start.pending")
            : t(lang, "Z39.input.submit")}
        </Button>
        {starting ? (
          <Button variant="ghostLg" disabled className="w-full md:w-auto">
            {t(lang, "Z39.input.manual")}
          </Button>
        ) : (
          <LinkButton
            href={manualHref}
            variant="ghostLg"
            className="w-full md:w-auto"
          >
            {t(lang, "Z39.input.manual")}
          </LinkButton>
        )}
      </div>
      <LongWaitHint active={starting} text={t(lang, "Z38.longwait.line")} />
    </form>
  );
}
