// Pure rules of the capture input and reading (Welle 2, Figma EVT-00a to 00j,
// ORG-103h to 103j). No framework or database imports, so it can be tested.

import {
  LIMITS,
  readImageSize,
  sniffImageType,
  type ImageType,
} from "./profile-publication";

export const CAPTURE_LIMITS = {
  images: 3,
  textChars: 20_000,
  // The character counter appears from 90 % of the limit.
  textCounterFrom: 18_000,
  // A reading that takes longer than this shows the "slow" state (EVT-00d2,
  // ORG-103h2) with the way out by hand.
  slowAfterMs: 90_000,
  // The reading screen asks the server again at this interval.
  pollMs: 3_000,
} as const;

export type CaptureStatus = "queued" | "running" | "done" | "empty" | "failed";

// Which sources a reading has. Decides the wording (Z37.*.flyer/text/both).
export type CaptureVariant = "flyer" | "text" | "both";

export function captureVariant(
  imageCount: number,
  hasText: boolean,
): CaptureVariant {
  if (imageCount > 0 && hasText) return "both";
  return imageCount > 0 ? "flyer" : "text";
}

export function textCounterVisible(length: number): boolean {
  return length >= CAPTURE_LIMITS.textCounterFrom;
}

export function textTooLong(length: number): boolean {
  return length > CAPTURE_LIMITS.textChars;
}

// "Eins davon reicht": at least one image or a text that is not blank.
export function hasCaptureInput(imageCount: number, text: string): boolean {
  return imageCount > 0 || text.trim().length > 0;
}

export function isReading(status: CaptureStatus): boolean {
  return status === "queued" || status === "running";
}

export function isSlow(
  status: CaptureStatus,
  createdAt: string,
  now: number,
): boolean {
  if (!isReading(status)) return false;
  const started = Date.parse(createdAt);
  return (
    Number.isFinite(started) && now - started >= CAPTURE_LIMITS.slowAfterMs
  );
}

// The four states of the start page card (ORG-103h, 103h2, 103i, 103j). A run
// with the result "nothing found" shares the card of a failed reading: the
// material stays, the organizer chooses other material or goes by hand.
export type CaptureHome = "running" | "slow" | "ready" | "failed";

export function captureHome(
  status: CaptureStatus,
  createdAt: string,
  now: number,
): CaptureHome {
  switch (status) {
    case "queued":
    case "running":
      return isSlow(status, createdAt, now) ? "slow" : "running";
    case "done":
      return "ready";
    default:
      return "failed";
  }
}

// Codes the input actions answer with; the screen turns them into catalog
// texts in the language of the page.
export type CaptureInputError =
  | "format"
  | "tooBig"
  | "tooMany"
  | "failed"
  | "textTooLong"
  | "missing"
  | "startFailed";

export type CaptureStartDetail =
  | "no_input"
  | "too_many_images"
  | "asset_invalid"
  | "text_too_long"
  | "run_open";

// create_capture_run raises 22023/DK003 with a DETAIL; 23505 is the unique
// index of the open run (a double click).
export function startErrorFromDb(error: {
  code?: string;
  details?: string | null;
}): CaptureStartDetail | "failed" {
  if (error.code === "23505") return "run_open";

  const detail = error.details ?? "";
  for (const known of [
    "no_input",
    "too_many_images",
    "asset_invalid",
    "text_too_long",
    "run_open",
  ] as const) {
    if (detail.includes(known)) return known;
  }
  return "failed";
}

// A flyer for reading is checked like a profile picture (content decides the
// type, 5 MB, a size that can be read), but without the minimum size: a small
// image is read like any other and may simply yield nothing (EVT-00f).
export type FlyerInspection =
  | { ok: true; type: ImageType }
  | { ok: false; code: "format" }
  | { ok: false; code: "tooBig"; bytes: number };

export function inspectFlyer(bytes: Uint8Array): FlyerInspection {
  const type = bytes.length > 0 ? sniffImageType(bytes) : null;

  if (!type) return { ok: false, code: "format" };
  if (bytes.length > LIMITS.imageBytes) {
    return { ok: false, code: "tooBig", bytes: bytes.length };
  }

  const size = readImageSize(bytes, type);

  if (!size || size.width < 1 || size.height < 1) {
    return { ok: false, code: "format" };
  }

  return { ok: true, type };
}
