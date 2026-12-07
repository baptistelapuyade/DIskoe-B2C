"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";

import { startCaptureWorker } from "@/lib/capture/worker";
import {
  CAPTURE_LIMITS,
  inspectFlyer,
  startErrorFromDb,
  textTooLong,
  type CaptureInputError,
} from "@/lib/domain/capture";
import { extensionFor, safeFileName } from "@/lib/domain/profile-publication";
import { requireOwner } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

// Actions of the capture input and reading (Welle 2, EVT-00a to 00j). The
// answers carry codes, never texts. Nothing the organizer uploaded or wrote is
// logged.

const NEW = "/organizer/events/new";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function newHref(profileId: string, sub = ""): string {
  return `${NEW}${sub}?profile=${profileId}`;
}

async function ownProfile(profileId: unknown): Promise<string> {
  const access = await requireOwner(NEW);

  if (
    typeof profileId !== "string" ||
    !access.profiles.some((profile) => profile.id === profileId)
  ) {
    notFound();
  }

  return profileId;
}

function uuid(value: unknown): string {
  if (typeof value !== "string" || !UUID.test(value)) notFound();
  return value;
}

export type FlyerUploadResult =
  | { status: "ok"; assetId: string; fileName: string | null }
  | {
      status: "error";
      code: Extract<CaptureInputError, "format" | "tooBig" | "failed">;
      bytes?: number;
    };

// Stores one flyer as an unused original. It belongs to no run yet: the run
// starts with "Flyer oder Text auslesen". An original that never reaches a run
// is removed by the purge after 24 hours.
export async function uploadCaptureFlyer(
  profileId: string,
  formData: FormData,
): Promise<FlyerUploadResult> {
  await ownProfile(profileId);

  const file = formData.get("image");

  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", code: "format" };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const inspected = inspectFlyer(bytes);

  if (!inspected.ok) {
    return inspected.code === "tooBig"
      ? { status: "error", code: "tooBig", bytes: inspected.bytes }
      : { status: "error", code: "format" };
  }

  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();

    if (!auth.user) return { status: "error", code: "failed" };

    const path = `${auth.user.id}/${crypto.randomUUID()}.${extensionFor(inspected.type)}`;
    const { error: uploadError } = await supabase.storage
      .from("private-media")
      .upload(path, bytes, { contentType: inspected.type, upsert: false });

    if (uploadError) return { status: "error", code: "failed" };

    const fileName = safeFileName(file.name);
    const { data: asset, error: assetError } = await supabase
      .from("media_assets")
      .insert({
        uploader_id: auth.user.id,
        private_object_path: path,
        mime_type: inspected.type,
        original_filename: fileName,
      })
      .select("id")
      .single();

    if (assetError || !asset) return { status: "error", code: "failed" };

    return { status: "ok", assetId: asset.id, fileName };
  } catch {
    return { status: "error", code: "failed" };
  }
}

// "Remove" on a flyer card: the file goes at once when no run uses it (the
// storage policy refuses a file that is in use). The database row follows with
// the daily purge. Best effort; the screen drops the card either way.
export async function removeCaptureFlyer(assetId: string): Promise<void> {
  await requireOwner(NEW);
  uuid(assetId);

  try {
    const supabase = await createClient();
    const { data: asset } = await supabase
      .from("media_assets")
      .select("private_object_path")
      .eq("id", assetId)
      .maybeSingle();

    if (asset) {
      await supabase.storage
        .from("private-media")
        .remove([asset.private_object_path]);
    }
  } catch {
    console.error("capture flyer not removed");
  }
}

export type StartCaptureResult = {
  status: "error";
  code: Extract<
    CaptureInputError,
    "missing" | "textTooLong" | "tooMany" | "startFailed"
  >;
};

// "Flyer oder Text auslesen": creates the run, tells the service and shows the
// reading page. A second click or a second tab finds the open run and lands on
// the same page.
export async function startCaptureRun(input: {
  profileId: string;
  assetIds: string[];
  text: string;
}): Promise<StartCaptureResult> {
  const profileId = await ownProfile(input.profileId);
  const assetIds = Array.isArray(input.assetIds)
    ? input.assetIds.filter(
        (id): id is string => typeof id === "string" && UUID.test(id),
      )
    : [];
  const text = typeof input.text === "string" ? input.text : "";

  if (textTooLong(text.trim().length)) {
    return { status: "error", code: "textTooLong" };
  }
  if (assetIds.length > CAPTURE_LIMITS.images) {
    return { status: "error", code: "tooMany" };
  }
  if (assetIds.length === 0 && text.trim().length === 0) {
    return { status: "error", code: "missing" };
  }

  const supabase = await createClient();
  const { data: runId, error } = await supabase.rpc("create_capture_run", {
    p_profile_id: profileId,
    p_asset_ids: assetIds,
    p_text: text,
  });

  if (error || !runId) {
    const reason = error ? startErrorFromDb(error) : "failed";

    if (reason === "run_open") {
      redirect(newHref(profileId));
    }
    if (reason === "no_input") return { status: "error", code: "missing" };
    if (reason === "text_too_long")
      return { status: "error", code: "textTooLong" };
    if (reason === "too_many_images")
      return { status: "error", code: "tooMany" };

    console.error("capture run not started");
    return { status: "error", code: "startFailed" };
  }

  await startCaptureWorker(runId);
  revalidatePath("/organizer");
  redirect(newHref(profileId));
}

// Throws the open run away and removes the originals nobody uses any more.
// Never blocks the organizer: a failure is logged without content and the
// caller goes on (the run then stays and shows up on the start page).
async function discardRun(runId: string): Promise<void> {
  try {
    const supabase = await createClient();
    const { data: paths, error } = await supabase.rpc("discard_capture_run", {
      p_run_id: runId,
    });

    if (error) {
      console.error(`capture run not discarded (${error.code ?? "unknown"})`);
      return;
    }

    if (paths && paths.length > 0) {
      await supabase.storage.from("private-media").remove(paths);
    }
  } catch {
    console.error("capture run not discarded");
  }
}

// "Event von Hand anlegen" while a reading is open (EVT-00d to 00f, ORG-103h2,
// 103j): the reading is cancelled, the material removed, and the manual start
// opens. A late result of the service finds no running run and is dropped.
export async function abortToManual(formData: FormData): Promise<void> {
  const profileId = await ownProfile(formData.get("profileId"));
  const runId = uuid(formData.get("runId"));

  await discardRun(runId);
  revalidatePath("/organizer");
  redirect(newHref(profileId, "/manual"));
}

// "Anderen Flyer oder Text wählen" (EVT-00f): material away, input again.
export async function restartInput(formData: FormData): Promise<void> {
  const profileId = await ownProfile(formData.get("profileId"));
  const runId = uuid(formData.get("runId"));

  await discardRun(runId);
  revalidatePath("/organizer");
  redirect(newHref(profileId, "/material"));
}

// "Noch einmal versuchen" (EVT-00e, ORG-103j): the failed run goes back to the
// queue with the same material.
export async function retryCapture(formData: FormData): Promise<void> {
  const profileId = await ownProfile(formData.get("profileId"));
  const runId = uuid(formData.get("runId"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("retry_capture_run", {
    p_run_id: runId,
  });

  if (error) {
    console.error(`capture run not retried (${error.code ?? "unknown"})`);
  } else {
    await startCaptureWorker(runId);
  }

  revalidatePath("/organizer");
  redirect(newHref(profileId));
}
