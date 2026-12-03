// Vertex AI (Google) behind `ExtractionProvider`. Plain fetch and WebCrypto,
// so it runs in Deno (Edge Function) and in Node (tests). No SDK.
//
// Region: Frankfurt (`europe-west3`) unless configured otherwise. Google's
// terms: no training with customer data without permission (Vertex AI data
// governance); inputs are cached for up to 24 hours unless caching is turned
// off in the project (see docs/runbooks/capture-extraction.md).
//
// Errors carry a code and the HTTP status, never the response body: the body
// can echo the material.

import {
  buildSystemInstruction,
  RESPONSE_SCHEMA,
  wrapOrganizerText,
} from "./prompt.ts";
import {
  type ExtractionInput,
  type ExtractionProvider,
  ProviderError,
  toBase64,
} from "./provider.ts";

export type ServiceAccount = {
  client_email: string;
  private_key: string;
  project_id: string;
};

export type VertexConfig = {
  serviceAccount: ServiceAccount;
  location?: string;
  model?: string;
  // Thinking effort of Gemini 3.x ("minimal" | "low" | "medium" | "high").
  // Unset: the model's own default (medium for gemini-3.5-flash).
  thinkingLevel?: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
  now?: () => number;
};

export const DEFAULT_LOCATION = "europe-west3";
export const DEFAULT_MODEL = "gemini-3.5-flash";

export const THINKING_LEVELS = ["minimal", "low", "medium", "high"] as const;
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];

// Empty means "the model's default". A value that is not a level is an error,
// not a silent default: a typo must not decide what a measurement measured.
export function parseThinkingLevel(
  value: string | null | undefined,
): ThinkingLevel | undefined {
  const text = (value ?? "").trim().toLowerCase();
  if (text === "") return undefined;
  if ((THINKING_LEVELS as readonly string[]).includes(text)) {
    return text as ThinkingLevel;
  }
  throw new ProviderError("provider_error", false, "unknown thinking level");
}
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/cloud-platform";

export function parseServiceAccount(json: string | undefined): ServiceAccount {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json ?? "");
  } catch {
    throw new ProviderError(
      "provider_error",
      false,
      "service account is not JSON",
    );
  }
  const record = parsed as Record<string, unknown> | null;
  if (
    !record ||
    typeof record.client_email !== "string" ||
    typeof record.private_key !== "string" ||
    typeof record.project_id !== "string"
  ) {
    throw new ProviderError(
      "provider_error",
      false,
      "service account lacks client_email, private_key or project_id",
    );
  }
  return {
    client_email: record.client_email,
    private_key: record.private_key,
    project_id: record.project_id,
  };
}

function base64Url(bytes: Uint8Array): string {
  return toBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function pemToBytes(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export class VertexProvider implements ExtractionProvider {
  readonly model: string;
  readonly thinkingLevel: ThinkingLevel | undefined;
  private readonly account: ServiceAccount;
  private readonly location: string;
  private readonly timeoutMs: number;
  private readonly doFetch: typeof fetch;
  private readonly now: () => number;
  private token: { value: string; expiresAt: number } | null = null;

  constructor(config: VertexConfig) {
    this.account = config.serviceAccount;
    this.location = config.location || DEFAULT_LOCATION;
    this.model = config.model || DEFAULT_MODEL;
    this.thinkingLevel = parseThinkingLevel(config.thinkingLevel);
    this.timeoutMs = config.timeoutMs ?? 60_000;
    this.doFetch = config.fetch ?? fetch;
    this.now = config.now ?? Date.now;
  }

  private async accessToken(): Promise<string> {
    const nowMs = this.now();
    if (this.token && this.token.expiresAt - 60_000 > nowMs) {
      return this.token.value;
    }

    const issuedAt = Math.floor(nowMs / 1000);
    const encoder = new TextEncoder();
    const header = base64Url(
      encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })),
    );
    const claims = base64Url(
      encoder.encode(
        JSON.stringify({
          iss: this.account.client_email,
          scope: SCOPE,
          aud: TOKEN_URL,
          iat: issuedAt,
          exp: issuedAt + 3600,
        }),
      ),
    );

    let signature: ArrayBuffer;
    try {
      const key = await crypto.subtle.importKey(
        "pkcs8",
        pemToBytes(this.account.private_key),
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["sign"],
      );
      signature = await crypto.subtle.sign(
        "RSASSA-PKCS1-v1_5",
        key,
        encoder.encode(header + "." + claims),
      );
    } catch {
      throw new ProviderError(
        "provider_error",
        false,
        "service account key is unusable",
      );
    }

    const assertion =
      header + "." + claims + "." + base64Url(new Uint8Array(signature));
    const response = await this.send(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    });
    if (!response.ok) {
      throw this.statusError(response.status, "token");
    }
    const data = (await response.json()) as {
      access_token?: unknown;
      expires_in?: unknown;
    };
    if (typeof data.access_token !== "string") {
      throw new ProviderError(
        "provider_error",
        false,
        "token answer without access_token",
      );
    }
    const lifetime =
      typeof data.expires_in === "number" ? data.expires_in : 3600;
    this.token = {
      value: data.access_token,
      expiresAt: nowMs + lifetime * 1000,
    };
    return data.access_token;
  }

  private async send(url: string, init: RequestInit): Promise<Response> {
    try {
      return await this.doFetch(url, {
        ...init,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const name = (error as { name?: string } | null)?.name;
      if (name === "TimeoutError" || name === "AbortError") {
        throw new ProviderError("timeout", true, "request timed out");
      }
      throw new ProviderError("provider_unavailable", true, "network error");
    }
  }

  // 408/429/5xx can pass later; 401/403 mean the access is wrong (a
  // configuration problem, not worth retrying); other 4xx are refused
  // requests.
  private statusError(status: number, step: string): ProviderError {
    if (status === 408 || status === 429 || status >= 500) {
      return new ProviderError(
        "provider_unavailable",
        true,
        step + " " + status,
      );
    }
    return new ProviderError("provider_error", false, step + " " + status);
  }

  async generate(input: ExtractionInput): Promise<unknown> {
    const token = await this.accessToken();
    const parts: Array<Record<string, unknown>> = [];

    if (input.flyers.length > 0) {
      parts.push({ text: "Flyer images (" + input.flyers.length + "):" });
      for (const flyer of input.flyers) {
        parts.push({
          inlineData: { mimeType: flyer.mimeType, data: toBase64(flyer.data) },
        });
      }
    }
    if (input.text) {
      parts.push({ text: "Text from the organizer:" });
      parts.push({ text: wrapOrganizerText(input.text) });
    }
    parts.push({ text: "Fill in the form for this one event." });

    const project = encodeURIComponent(this.account.project_id);
    const url =
      "https://" +
      this.location +
      "-aiplatform.googleapis.com/v1/projects/" +
      project +
      "/locations/" +
      this.location +
      "/publishers/google/models/" +
      encodeURIComponent(this.model) +
      ":generateContent";

    const response = await this.send(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemInstruction(input.today) }],
        },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
          ...(this.thinkingLevel
            ? {
                thinkingConfig: {
                  thinkingLevel: this.thinkingLevel.toUpperCase(),
                },
              }
            : {}),
        },
      }),
    });

    if (!response.ok) {
      if (response.status === 401) this.token = null;
      throw this.statusError(response.status, "generate");
    }

    let body: {
      candidates?: Array<{
        finishReason?: string;
        content?: { parts?: Array<{ text?: string }> };
      }>;
      promptFeedback?: { blockReason?: string };
      usageMetadata?: {
        promptTokenCount?: unknown;
        candidatesTokenCount?: unknown;
        thoughtsTokenCount?: unknown;
      };
    };
    try {
      body = await response.json();
    } catch {
      throw new ProviderError("provider_error", true, "answer is not JSON");
    }

    if (input.onUsage && body.usageMetadata) {
      const count = (n: unknown) =>
        typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : 0;
      input.onUsage({
        promptTokens: count(body.usageMetadata.promptTokenCount),
        outputTokens: count(body.usageMetadata.candidatesTokenCount),
        thoughtTokens: count(body.usageMetadata.thoughtsTokenCount),
      });
    }

    if (body.promptFeedback?.blockReason) {
      throw new ProviderError("unreadable", false, "material was blocked");
    }
    const candidate = body.candidates?.[0];
    if (!candidate) {
      throw new ProviderError("unreadable", false, "no candidate");
    }
    if (candidate.finishReason && candidate.finishReason !== "STOP") {
      const blocked = [
        "SAFETY",
        "PROHIBITED_CONTENT",
        "BLOCKLIST",
        "SPII",
        "IMAGE_SAFETY",
      ];
      if (blocked.includes(candidate.finishReason)) {
        throw new ProviderError("unreadable", false, "answer was blocked");
      }
      throw new ProviderError(
        "provider_error",
        true,
        "finish " + candidate.finishReason,
      );
    }

    const text = (candidate.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("");
    try {
      return JSON.parse(text);
    } catch {
      throw new ProviderError(
        "provider_error",
        true,
        "answer is not valid JSON",
      );
    }
  }
}
