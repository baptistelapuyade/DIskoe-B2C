// The work of the Edge Function `capture-worker`, free of any runtime or
// database client: everything it needs comes in through `WorkerDeps`. The
// function (index.ts) wires it to Supabase; the tests wire it to fakes.
//
// Actions (POST, header `x-worker-secret`):
//   { action: "extract", runId }  read one run (called by the app after the
//                                 run was created)
//   { action: "sweep" }           pick up runs nobody started or that
//                                 stalled (called by pg_cron every minute)
//   { action: "purge" }           delete material past its retention (daily)
//
// Logs carry the run id, the outcome and counts. Never material, never a
// value, never an address.

import {
  berlinToday,
  type ExtractionProvider,
  extractEvent,
  type FlyerImage,
  type ProviderErrorCode,
  type Usage,
} from "./provider.ts";
import type { CaptureResult } from "./schema.ts";

export const MAX_ATTEMPTS = 3;
export const SWEEP_AFTER_SECONDS = 20;
export const SWEEP_BATCH = 2;
// An Edge Function may run about 150 s; a reading takes up to 60 s.
export const SWEEP_BUDGET_MS = 80_000;

export type ClaimedRun = {
  id: string;
  source_text: string | null;
  attempts: number;
};

export type FlyerRef = { position: number; path: string; mimeType: string };

export type FinalStatus = "done" | "empty" | "failed";

export type WorkerDeps = {
  provider: ExtractionProvider | null;
  claim(runId: string): Promise<ClaimedRun | null>;
  loadFlyers(runId: string): Promise<FlyerRef[]>;
  download(path: string): Promise<Uint8Array | null>;
  finish(
    runId: string,
    status: FinalStatus,
    result: CaptureResult | null,
    model: string | null,
    errorCode: ProviderErrorCode | null,
  ): Promise<boolean>;
  release(runId: string): Promise<void>;
  listPending(olderThanSeconds: number, limit: number): Promise<string[]>;
  purge(): Promise<string[]>;
  removeFiles(paths: string[]): Promise<void>;
  now(): Date;
  log(entry: Record<string, string | number | boolean>): void;
};

export type RunOutcome =
  "done" | "empty" | "failed" | "released" | "skipped" | "not_configured";

export async function processRun(
  deps: WorkerDeps,
  runId: string,
): Promise<RunOutcome> {
  if (!deps.provider) {
    deps.log({ event: "capture_run", run: runId, outcome: "not_configured" });
    return "not_configured";
  }
  const provider = deps.provider;
  const started = deps.now().getTime();
  const run = await deps.claim(runId);
  if (!run) {
    deps.log({ event: "capture_run", run: runId, outcome: "skipped" });
    return "skipped";
  }

  // Token counts of the request (a holder object, because the callback runs
  // inside the provider).
  const usage: { value: Usage | null } = { value: null };

  const done = (
    outcome: RunOutcome,
    extra: Record<string, string | number | boolean> = {},
  ) =>
    deps.log({
      event: "capture_run",
      run: runId,
      outcome,
      attempt: run.attempts,
      ms: deps.now().getTime() - started,
      thinking: provider.thinkingLevel ?? "default",
      ...(usage.value
        ? {
            tokens_in: usage.value.promptTokens,
            tokens_out: usage.value.outputTokens,
            tokens_think: usage.value.thoughtTokens,
          }
        : {}),
      ...extra,
    });

  const fail = async (
    code: ProviderErrorCode,
    detail?: string,
  ): Promise<RunOutcome> => {
    await deps.finish(runId, "failed", null, null, code);
    done("failed", detail ? { code, detail } : { code });
    return "failed";
  };

  const refs = await deps.loadFlyers(runId);
  const flyers: FlyerImage[] = [];
  for (const ref of [...refs].sort((a, b) => a.position - b.position)) {
    const data = await deps.download(ref.path);
    if (!data) return fail("unreadable");
    flyers.push({ mimeType: ref.mimeType, data });
  }

  const outcome = await extractEvent(
    {
      flyers,
      text: run.source_text,
      today: berlinToday(deps.now()),
      onUsage: (u) => {
        usage.value = u;
      },
    },
    provider,
  );

  if (outcome.kind === "failed") {
    if (outcome.retryable && run.attempts < MAX_ATTEMPTS) {
      // Back to the queue; the sweep takes it again.
      await deps.release(runId);
      done(
        "released",
        outcome.detail
          ? { code: outcome.code, detail: outcome.detail }
          : { code: outcome.code },
      );
      return "released";
    }
    return fail(outcome.code, outcome.detail);
  }

  if (outcome.kind === "empty") {
    await deps.finish(runId, "empty", null, outcome.model, null);
    done("empty", { model: outcome.model, dropped: outcome.dropped.length });
    return "empty";
  }

  await deps.finish(runId, "done", outcome.result, outcome.model, null);
  done("done", { model: outcome.model, dropped: outcome.dropped.length });
  return "done";
}

export async function sweep(deps: WorkerDeps): Promise<number> {
  const started = deps.now().getTime();
  const ids = await deps.listPending(SWEEP_AFTER_SECONDS, SWEEP_BATCH);
  let handled = 0;
  for (const id of ids) {
    if (deps.now().getTime() - started > SWEEP_BUDGET_MS) break;
    await processRun(deps, id);
    handled += 1;
  }
  deps.log({ event: "capture_sweep", found: ids.length, handled });
  return handled;
}

export async function purgeMaterial(deps: WorkerDeps): Promise<number> {
  const paths = await deps.purge();
  // Files are removed after the rows are gone (the database function returns
  // the paths of rows it deleted). A failure leaves orphan files, which the
  // next purge cannot find again, so it is logged loudly.
  if (paths.length > 0) {
    await deps.removeFiles(paths);
  }
  deps.log({ event: "capture_purge", files: paths.length });
  return paths.length;
}

function safeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  const length = Math.max(x.length, y.length);
  for (let i = 0; i < length; i += 1) {
    diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  }
  return diff === 0;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type HandlerResult = {
  response: Response;
  // Work that continues after the answer (Edge Runtime `waitUntil`).
  background?: Promise<unknown>;
};

export async function handleRequest(
  request: Request,
  deps: WorkerDeps,
  secret: string | undefined,
): Promise<HandlerResult> {
  const json = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });

  if (!secret || secret.length < 24) {
    // Not configured: refuse everything rather than run open.
    return { response: json(500, { error: "not_configured" }) };
  }
  if (request.method !== "POST") {
    return { response: json(405, { error: "method" }) };
  }
  const given = request.headers.get("x-worker-secret") ?? "";
  if (!safeEqual(given, secret)) {
    return { response: json(401, { error: "unauthorized" }) };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: json(400, { error: "body" }) };
  }
  const action = (body as { action?: unknown } | null)?.action;

  if (action === "extract") {
    const runId = (body as { runId?: unknown }).runId;
    if (typeof runId !== "string" || !UUID.test(runId)) {
      return { response: json(400, { error: "runId" }) };
    }
    return {
      response: json(202, { accepted: true }),
      background: processRun(deps, runId.toLowerCase()).catch(() =>
        deps.log({ event: "capture_run", run: runId, outcome: "crashed" }),
      ),
    };
  }
  if (action === "sweep") {
    return {
      response: json(202, { accepted: true }),
      background: sweep(deps).catch(() =>
        deps.log({ event: "capture_sweep", outcome: "crashed" }),
      ),
    };
  }
  if (action === "purge") {
    return {
      response: json(202, { accepted: true }),
      background: purgeMaterial(deps).catch(() =>
        deps.log({ event: "capture_purge", outcome: "crashed" }),
      ),
    };
  }
  return { response: json(400, { error: "action" }) };
}
