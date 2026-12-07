// The own interface in front of the model provider (ADR-007):
// `extractEvent(input, provider)`. The provider returns the raw answer of the
// model; this file checks it with `parseExtraction`, so nothing the provider
// returns reaches the database unchecked.

import {
  type CaptureResult,
  type FieldName,
  LIMITS,
  parseExtraction,
} from "./schema.ts";

export const MAX_FLYERS = 3;
// Gemini takes inline data up to about 20 MB per request, and base64 adds a
// third. The bucket allows 5 MB per file, so three large files can exceed it.
export const MAX_TOTAL_BYTES = 14 * 1024 * 1024;
export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;

export type FlyerImage = { mimeType: string; data: Uint8Array };

// Token counts of one request, as the provider reports them. Counts only, no
// content. Used for the cost measurement (ADR-007) and the logs.
export type Usage = {
  promptTokens: number;
  outputTokens: number;
  thoughtTokens: number;
};

export type ExtractionInput = {
  flyers: FlyerImage[];
  text: string | null;
  // "YYYY-MM-DD" in Europe/Berlin.
  today: string;
  // Called once per request when the provider reports token counts, also
  // when the answer is rejected afterwards (the request was still billed).
  onUsage?: (usage: Usage) => void;
};

export type ProviderErrorCode =
  "provider_unavailable" | "provider_error" | "unreadable" | "timeout";

// `retryable`: the same request may work later (limit reached, outage,
// timeout). A refused request or a configuration error does not.
export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly retryable: boolean;

  constructor(code: ProviderErrorCode, retryable: boolean, message: string) {
    super(message);
    this.name = "ProviderError";
    this.code = code;
    this.retryable = retryable;
  }
}

export interface ExtractionProvider {
  readonly model: string;
  // Thinking effort the provider asks for; unset means the model's default.
  readonly thinkingLevel?: string;
  // Returns the model's answer as parsed JSON, unchecked.
  generate(input: ExtractionInput): Promise<unknown>;
}

export type ExtractionOutcome =
  | {
      kind: "done";
      result: CaptureResult;
      model: string;
      dropped: FieldName[];
    }
  | { kind: "empty"; model: string; dropped: FieldName[] }
  | {
      kind: "failed";
      code: ProviderErrorCode;
      retryable: boolean;
      // Step and HTTP status of the provider call ("generate 400"). The
      // ProviderError messages are fixed strings that never carry material.
      detail?: string;
    };

export function berlinToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts; // en-CA formats as YYYY-MM-DD
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function extractEvent(
  input: ExtractionInput,
  provider: ExtractionProvider,
): Promise<ExtractionOutcome> {
  const text = input.text && input.text.trim() !== "" ? input.text : null;
  const total = input.flyers.reduce((sum, f) => sum + f.data.length, 0);

  if (
    (input.flyers.length === 0 && text === null) ||
    input.flyers.length > MAX_FLYERS ||
    (text !== null && text.length > LIMITS.sourceText) ||
    total > MAX_TOTAL_BYTES ||
    input.flyers.some(
      (f) =>
        f.data.length === 0 ||
        !(ALLOWED_MIME as readonly string[]).includes(f.mimeType),
    )
  ) {
    return { kind: "failed", code: "unreadable", retryable: false };
  }

  let raw: unknown;
  try {
    raw = await provider.generate({ ...input, text });
  } catch (error) {
    if (error instanceof ProviderError) {
      return {
        kind: "failed",
        code: error.code,
        retryable: error.retryable,
        detail: error.message,
      };
    }
    return { kind: "failed", code: "provider_error", retryable: true };
  }

  const { result, dropped, found } = parseExtraction(raw, {
    flyers: input.flyers.length,
    sourceText: text,
    today: input.today,
  });

  if (found === 0) {
    return { kind: "empty", model: provider.model, dropped };
  }
  return { kind: "done", result, model: provider.model, dropped };
}
