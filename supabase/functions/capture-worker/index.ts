// Edge Function `capture-worker` (Supabase, Frankfurt): reads flyer images and
// text with the Google model and writes the suggestions into `capture_runs`.
// The logic is in ../_shared/capture/worker.ts; this file only connects it.
//
// Secrets (names only; values are set in the Supabase dashboard, never in git):
//   CAPTURE_WORKER_SECRET        shared secret of the callers (app, pg_cron)
//   GOOGLE_SERVICE_ACCOUNT_JSON  service account key of the Google project
//   GOOGLE_CLOUD_LOCATION        optional, default europe-west3
//   CAPTURE_MODEL                optional, default gemini-3.5-flash
//   CAPTURE_THINKING_LEVEL       optional: minimal | low | medium | high
//                                (empty = the model's default, medium)
// Provided by Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.

import { createClient } from "npm:@supabase/supabase-js@2.109.0";

import type { ExtractionProvider } from "../_shared/capture/provider.ts";
import {
  parseServiceAccount,
  VertexProvider,
} from "../_shared/capture/vertex.ts";
import {
  type ClaimedRun,
  type FinalStatus,
  type FlyerRef,
  handleRequest,
  type WorkerDeps,
} from "../_shared/capture/worker.ts";

// The Edge Runtime keeps a request alive until the promise passed here ends.
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

const BUCKET = "private-media";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false, autoRefreshToken: false } },
);

function buildProvider(): ExtractionProvider | null {
  const raw = Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON");
  if (!raw) return null;
  try {
    return new VertexProvider({
      serviceAccount: parseServiceAccount(raw),
      location: Deno.env.get("GOOGLE_CLOUD_LOCATION") || undefined,
      model: Deno.env.get("CAPTURE_MODEL") || undefined,
      thinkingLevel: Deno.env.get("CAPTURE_THINKING_LEVEL") || undefined,
    });
  } catch {
    return null;
  }
}

// One provider per instance, so that the access token is reused.
const provider = buildProvider();

const deps: WorkerDeps = {
  provider,

  async claim(runId) {
    const { data, error } = await supabase.rpc("claim_capture_run", {
      p_run_id: runId,
    });
    if (error) throw new Error("claim " + error.code);
    // A null composite can come back as a row of nulls.
    const row = data as (ClaimedRun & { id: string | null }) | null;
    return row && row.id ? row : null;
  },

  async loadFlyers(runId) {
    const { data, error } = await supabase
      .from("capture_run_flyers")
      .select("position, media_assets(private_object_path, mime_type)")
      .eq("run_id", runId)
      .order("position");
    if (error) throw new Error("flyers " + error.code);
    const refs: FlyerRef[] = [];
    for (const item of data ?? []) {
      const asset = Array.isArray(item.media_assets)
        ? item.media_assets[0]
        : item.media_assets;
      if (asset) {
        refs.push({
          position: item.position as number,
          path: asset.private_object_path as string,
          mimeType: asset.mime_type as string,
        });
      }
    }
    return refs;
  },

  async download(path) {
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !data) return null;
    return new Uint8Array(await data.arrayBuffer());
  },

  async finish(runId, status: FinalStatus, result, model, errorCode) {
    const { data, error } = await supabase.rpc("finish_capture_run", {
      p_run_id: runId,
      p_status: status,
      p_result: result,
      p_model: model,
      p_error_code: errorCode,
    });
    if (error) throw new Error("finish " + error.code);
    return data === true;
  },

  async release(runId) {
    const { error } = await supabase.rpc("release_capture_run", {
      p_run_id: runId,
    });
    if (error) throw new Error("release " + error.code);
  },

  async listPending(olderThanSeconds, limit) {
    const now = Date.now();
    const queuedBefore = new Date(now - olderThanSeconds * 1000).toISOString();
    const staleBefore = new Date(now - 10 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("capture_runs")
      .select("id")
      .or(
        "and(status.eq.queued,updated_at.lt." +
          queuedBefore +
          ")," +
          "and(status.eq.running,claimed_at.lt." +
          staleBefore +
          ")",
      )
      .order("updated_at")
      .limit(limit);
    if (error) throw new Error("pending " + error.code);
    return (data ?? []).map((row) => row.id as string);
  },

  async purge() {
    const { data, error } = await supabase.rpc("purge_capture_runs");
    if (error) throw new Error("purge " + error.code);
    return (data ?? []) as string[];
  },

  async removeFiles(paths) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await supabase.storage
        .from(BUCKET)
        .remove(paths.slice(i, i + 100));
      if (error) throw new Error("remove");
    }
  },

  now: () => new Date(),
  log: (entry) => console.log(JSON.stringify(entry)),
};

Deno.serve(async (request) => {
  const { response, background } = await handleRequest(
    request,
    deps,
    Deno.env.get("CAPTURE_WORKER_SECRET"),
  );
  if (background) {
    EdgeRuntime.waitUntil(background);
  }
  return response;
});
