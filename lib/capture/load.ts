import type { SupabaseClient } from "@supabase/supabase-js";

import type { CaptureStatus, CaptureVariant } from "@/lib/domain/capture";
import { captureVariant } from "@/lib/domain/capture";
import type { Database } from "@/lib/db/types";

import type { CaptureResult } from "../../supabase/functions/_shared/capture/schema";
import { parseStoredResult } from "./result";

type Client = SupabaseClient<Database>;

export type CaptureFlyer = {
  assetId: string;
  fileName: string | null;
  // Short-lived address of the original, for "View" and the thumbnail.
  url: string | null;
};

export type OpenCaptureRun = {
  id: string;
  status: CaptureStatus;
  createdAt: string;
  errorCode: string | null;
  sourceText: string | null;
  variant: CaptureVariant;
  flyers: CaptureFlyer[];
  // The suggestions of a finished reading (status "done"). Never confirmed.
  result: CaptureResult | null;
};

type RunRow = {
  id: string;
  status: CaptureStatus;
  created_at: string;
  error_code: string | null;
  source_text: string | null;
  result: unknown;
};

const RUN_COLUMNS = "id, status, created_at, error_code, source_text, result";

// A run with its flyers and the short-lived addresses of the originals.
async function withFlyers(
  supabase: Client,
  run: RunRow,
): Promise<OpenCaptureRun> {
  const { data: links } = await supabase
    .from("capture_run_flyers")
    .select("position, asset_id")
    .eq("run_id", run.id)
    .order("position");

  const assetIds = (links ?? []).map((link) => link.asset_id);
  const { data: assets } = assetIds.length
    ? await supabase
        .from("media_assets")
        .select("id, private_object_path, original_filename")
        .in("id", assetIds)
    : { data: [] };

  const flyers: CaptureFlyer[] = await Promise.all(
    assetIds.map(async (assetId) => {
      const asset = (assets ?? []).find(
        (candidate) => candidate.id === assetId,
      );
      let url: string | null = null;

      if (asset) {
        const { data: signed } = await supabase.storage
          .from("private-media")
          .createSignedUrl(asset.private_object_path, 300);
        url = signed?.signedUrl ?? null;
      }

      return { assetId, fileName: asset?.original_filename ?? null, url };
    }),
  );

  return {
    id: run.id,
    status: run.status,
    createdAt: run.created_at,
    errorCode: run.error_code,
    sourceText: run.source_text,
    variant: captureVariant(flyers.length, Boolean(run.source_text)),
    flyers,
    result: run.status === "done" ? parseStoredResult(run.result) : null,
  };
}

// The one open run of a profile (a run not tied to an event draft yet), with
// its flyers. Row Level Security shows only the owner's runs. Nothing the
// organizer wrote or uploaded is logged.
export async function loadOpenCaptureRun(
  supabase: Client,
  profileId: string,
): Promise<OpenCaptureRun | null> {
  const { data: run } = await supabase
    .from("capture_runs")
    .select(RUN_COLUMNS)
    .eq("profile_id", profileId)
    .is("event_linked_at", null)
    .maybeSingle();

  return run ? withFlyers(supabase, run) : null;
}

// The run an event draft was made from (tied at "Passt so"), for the steps that
// go on checking its suggestions (Figma EVT-02d, 04e). Row Level Security shows
// only the owner's runs; an event without a run, or whose originals are gone,
// gives null or a run without flyers.
export async function loadCaptureRunForEvent(
  supabase: Client,
  eventId: string,
): Promise<OpenCaptureRun | null> {
  const { data: run } = await supabase
    .from("capture_runs")
    .select(RUN_COLUMNS)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return run ? withFlyers(supabase, run) : null;
}

export type CaptureSummary = {
  id: string;
  status: CaptureStatus;
  createdAt: string;
};

// For the start page: the open run of each profile, by profile ID.
export async function loadCaptureSummaries(
  supabase: Client,
  profileIds: string[],
): Promise<Map<string, CaptureSummary>> {
  const result = new Map<string, CaptureSummary>();

  if (profileIds.length === 0) return result;

  const { data } = await supabase
    .from("capture_runs")
    .select("id, profile_id, status, created_at")
    .in("profile_id", profileIds)
    .is("event_linked_at", null);

  for (const row of data ?? []) {
    result.set(row.profile_id, {
      id: row.id,
      status: row.status,
      createdAt: row.created_at,
    });
  }

  return result;
}
