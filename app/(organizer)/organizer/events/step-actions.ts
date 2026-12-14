"use server";

import { revalidatePath } from "next/cache";

import { requireOwner } from "@/lib/auth/server";
import {
  extensionFor,
  inspectProfileImage,
  safeFileName,
  type ImageInspection,
} from "@/lib/domain/profile-publication";
import {
  hasAmount,
  parseEventInput,
  type EventFormInput,
} from "@/lib/domain/event-publication";
import {
  EVENT_STEPS,
  nextStepPath,
  validateStep,
  type EventStep,
  type StepErrors,
  type StepInput,
  type StepIntent,
} from "@/lib/domain/event-steps";
import {
  createEventDraft,
  ensureEditableEventDraft,
  loadEventRevision,
} from "@/lib/event/draft";
import { createConfirmedEventUse } from "@/lib/event/image-use";
import { requireOwnedEvent } from "@/lib/event/load";
import {
  EMPTY_FORM_VALUES,
  rowToFormValues,
  valuesToRow,
  type EventFormValues,
} from "@/lib/event/values";
import { parseStoredResult } from "@/lib/capture/result";
import { basicsSuggestion, withoutUntouched } from "@/lib/capture/suggest";
import {
  stepSuggestions,
  withoutUntouchedGroups,
} from "@/lib/capture/step-suggest";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Saves one of the event steps (Figma EVT-01 to EVT-06). The
// answer carries codes, never texts: the screen looks them up in the catalog
// in the language of the organizer. Nothing a person typed is logged.
export type StepResult =
  | { status: "saved"; next: string }
  | { status: "invalid"; errors: StepErrors }
  | { status: "failed" };

export type StepRequest = {
  step: EventStep;
  intent: StepIntent;
  // null while the event does not exist yet (the first step of a new event).
  eventId: string | null;
  profileId: string;
  input: StepInput;
  // The reading the first step starts from (the suggestions way, Figma
  // EVT-01d). Only for the first save of a new event: it ties the reading to
  // the draft.
  captureRunId?: string;
};

const FAILED: StepResult = { status: "failed" };

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

// Only the fields of the step are taken over; the rest of the draft stays as
// saved, so that saving one step never clears another.
function overlay(
  step: EventStep,
  current: EventFormValues,
  input: StepInput,
): EventFormValues {
  if (step === "basics") {
    return {
      ...current,
      title: text(input.title),
      description: text(input.description),
      format: text(input.format),
    };
  }

  if (step === "time") {
    const endUnknown = input.endUnknown === true;

    return {
      ...current,
      startDate: text(input.startDate),
      startTime: text(input.startTime),
      endUnknown,
      endDate: endUnknown ? "" : text(input.endDate),
      endTime: endUnknown ? "" : text(input.endTime),
    };
  }

  if (step === "place") {
    return {
      ...current,
      placeName: text(input.placeName),
      addressLine: text(input.addressLine),
      postalCode: text(input.postalCode),
      city: text(input.city),
    };
  }

  if (step === "price") {
    return {
      ...current,
      priceModel: text(input.priceModel),
      priceAmount: text(input.priceAmount),
      priceAmountMax: text(input.priceAmountMax),
      priceFees: text(input.priceFees),
      accessKinds: input.accessKinds ?? [],
      onlineTicketUrl: text(input.onlineTicketUrl),
      onlineRegistrationUrl: text(input.onlineRegistrationUrl),
      onlineTicketAvailability: text(input.onlineTicketAvailability),
      // Not sent (older callers): the stored one stays. The price form always
      // sends the chosen currency.
      priceCurrency:
        input.priceCurrency === undefined
          ? current.priceCurrency
          : text(input.priceCurrency),
    };
  }

  if (step === "atmosphere") {
    return {
      ...current,
      atmosphereTags: input.atmosphereTags ?? [],
      atmosphereDescription: text(input.atmosphereDescription),
    };
  }

  // The image step keeps its description on the picture, not on the draft.
  return current;
}

function isEmptyStep(step: EventStep, input: StepInput): boolean {
  const fields: Array<keyof StepInput> =
    step === "basics"
      ? ["title", "description", "format"]
      : step === "time"
        ? ["startDate", "startTime", "endDate", "endTime"]
        : ["placeName", "addressLine", "postalCode", "city"];

  return (
    fields.every((field) => text(input[field]).trim() === "") &&
    input.endUnknown !== true
  );
}

function inputFromValues(values: EventFormValues): EventFormInput {
  return { ...values, endUnknown: values.endUnknown ? "on" : null };
}

function destination(
  eventId: string,
  step: EventStep,
  intent: StepIntent,
): string {
  const base = `/organizer/events/${eventId}`;

  if (intent === "later") {
    return `${base}/saved`;
  }

  const next = nextStepPath(step);

  // After the atmosphere comes the optional step 7 "Mehr zum Abend".
  return `${base}/edit/${next}`;
}

export async function saveEventStep(request: StepRequest): Promise<StepResult> {
  const { step, intent, eventId, profileId } = request;
  let input = request.input;
  const captureRunId =
    typeof request.captureRunId === "string" && UUID.test(request.captureRunId)
      ? request.captureRunId
      : null;

  if (
    !(EVENT_STEPS as readonly string[]).includes(step) ||
    (intent !== "next" && intent !== "later")
  ) {
    return FAILED;
  }

  const errors = validateStep(step, input, intent);

  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }

  const supabase = await createClient();

  try {
    if (eventId === null) {
      const access = await requireOwner("/organizer/events/new");

      if (!access.profiles.some((profile) => profile.id === profileId)) {
        return FAILED;
      }

      // On the suggestions way "later" keeps only what the organizer wrote or
      // changed. A suggestion that was not checked is not saved: it stays in
      // the reading.
      if (captureRunId && intent === "later" && step === "basics") {
        const { data: run } = await supabase
          .from("capture_runs")
          .select("result")
          .eq("id", captureRunId)
          .eq("profile_id", profileId)
          .maybeSingle();
        const result = parseStoredResult(run?.result);

        if (result) {
          input = {
            ...input,
            ...withoutUntouched(
              { title: text(input.title), format: text(input.format) },
              basicsSuggestion(result),
            ),
          };
        }
      }

      // "Later" without anything typed: there is nothing to keep, and no empty
      // draft is created.
      if (intent === "later" && isEmptyStep(step, input)) {
        return { status: "saved", next: "/organizer" };
      }

      const merged = overlay(step, EMPTY_FORM_VALUES, input);
      const parsed = parseEventInput(inputFromValues(merged));
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id;

      if (!parsed.ok || !userId) {
        return FAILED;
      }

      const newId = await createEventDraft(
        supabase,
        userId,
        profileId,
        parsed.value,
        merged.title.trim(),
      );

      // The reading belongs to the draft from now on. If the tie fails, the
      // draft is kept and the way goes on: the reading stays open and is
      // shown again, which is better than losing what was just saved.
      if (captureRunId) {
        await supabase.rpc("link_capture_run_event", {
          p_run_id: captureRunId,
          p_event_id: newId,
        });
      }

      revalidatePath("/organizer");
      return { status: "saved", next: destination(newId, step, intent) };
    }

    const { userId, event } = await requireOwnedEvent(
      eventId,
      `/organizer/events/${eventId}/edit`,
    );

    // The image step saves only the description of the picture; the picture
    // itself is uploaded when it is chosen.
    if (step === "image") {
      const altText = text(input.altText).trim();

      if (
        !(await saveImageDescription(supabase, userId, event, altText || null))
      ) {
        return FAILED;
      }

      revalidatePath(`/organizer/events/${eventId}`, "layout");
      return { status: "saved", next: destination(eventId, step, intent) };
    }

    const revision = event.draftRevisionId
      ? await loadEventRevision(supabase, event.draftRevisionId)
      : null;
    const current = revision ? rowToFormValues(revision) : EMPTY_FORM_VALUES;
    // On "later" only what the organizer wrote or changed is kept; a suggestion
    // that was not checked stays in the reading (steps 2, 3 and 4).
    if (
      intent === "later" &&
      captureRunId &&
      (step === "time" || step === "place" || step === "price")
    ) {
      const { data: run } = await supabase
        .from("capture_runs")
        .select("result")
        .eq("id", captureRunId)
        .eq("event_id", eventId)
        .maybeSingle();
      const result = parseStoredResult(run?.result);

      if (result) {
        input = withoutUntouchedGroups(
          input,
          current,
          stepSuggestions("en", step, result),
        );
      }
    }

    // An amount without a currency is not saved: the stored currency is the
    // database default, and the price would show as euros (UX-01).
    if (
      intent === "later" &&
      step === "price" &&
      input.priceCurrency === "" &&
      hasAmount(text(input.priceModel))
    ) {
      input = {
        ...input,
        priceModel: "",
        priceAmount: "",
        priceAmountMax: "",
        priceFees: "",
      };
    }

    const merged = overlay(step, current, input);
    const parsed = parseEventInput(inputFromValues(merged));

    if (!parsed.ok) {
      return FAILED;
    }

    const { revisionId } = await ensureEditableEventDraft(
      supabase,
      userId,
      event,
    );

    // Row Level Security filters silently: an update that touches no row is a
    // failure, not a success.
    const { data, error } = await supabase
      .from("event_revisions")
      .update(valuesToRow(parsed.value))
      .eq("id", revisionId)
      .select("id");

    if (error || !data || data.length !== 1) {
      return FAILED;
    }

    revalidatePath(`/organizer/events/${eventId}`, "layout");
    revalidatePath("/organizer");

    return { status: "saved", next: destination(eventId, step, intent) };
  } catch (error) {
    // The framework signals redirect() and notFound() by throwing; those must
    // pass through. Everything else is a failed save.
    if (
      error instanceof Error &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string" &&
      /^NEXT_(REDIRECT|HTTP_ERROR_FALLBACK|NOT_FOUND)/.test(
        (error as { digest: string }).digest,
      )
    ) {
      throw error;
    }

    return FAILED;
  }
}

// ---------------------------------------------------------------------------
// Event image (Figma EVT-05a to 05f)
// ---------------------------------------------------------------------------
type Client = Awaited<ReturnType<typeof createClient>>;

// The description of the current picture. The use is edited in place while no
// confirmed revision refers to it; otherwise a new use of the same file takes
// over and the old revisions keep what they showed. Without a picture there is
// nothing to describe: that is fine, the description is saved with the picture.
async function saveImageDescription(
  supabase: Client,
  userId: string,
  event: Awaited<ReturnType<typeof requireOwnedEvent>>["event"],
  altText: string | null,
): Promise<boolean> {
  const revision = event.draftRevisionId
    ? await loadEventRevision(supabase, event.draftRevisionId)
    : null;

  if (!revision?.event_image_use_id) {
    return true;
  }

  const { data: use } = await supabase
    .from("media_uses")
    .select("id, asset_id, alt_text")
    .eq("id", revision.event_image_use_id)
    .maybeSingle();

  if (!use) {
    return false;
  }

  if ((use.alt_text ?? null) === altText) {
    return true;
  }

  const { data: updated, error } = await supabase
    .from("media_uses")
    .update({ alt_text: altText })
    .eq("id", use.id)
    .select("id");

  if (!error && updated && updated.length === 1) {
    return true;
  }

  const useId = await createConfirmedEventUse(supabase, {
    assetId: use.asset_id,
    eventId: event.id,
    altText,
  });

  return (
    useId !== null && (await linkEventImage(supabase, userId, event, useId))
  );
}

async function linkEventImage(
  supabase: Client,
  userId: string,
  event: Awaited<ReturnType<typeof requireOwnedEvent>>["event"],
  useId: string,
): Promise<boolean> {
  const { revisionId } = await ensureEditableEventDraft(
    supabase,
    userId,
    event,
  );

  const { data, error } = await supabase
    .from("event_revisions")
    .update({ event_image_use_id: useId })
    .eq("id", revisionId)
    .select("id");

  return !error && data !== null && data.length === 1;
}

export type EventImageResult =
  | { status: "ok" }
  | {
      status: "error";
      code: "tooBig" | "tooSmall" | "format" | "failed";
      // Only for tooBig (bytes) and tooSmall (width, height).
      bytes?: number;
      width?: number;
      height?: number;
    };

type OwnedEvent = Awaited<ReturnType<typeof requireOwnedEvent>>["event"];

// The error a failed inspection of an image file stands for.
function imageError(
  inspected: Exclude<ImageInspection, { ok: true }>,
): EventImageResult {
  switch (inspected.code) {
    case "tooBig":
      return { status: "error", code: "tooBig", bytes: inspected.bytes };
    case "tooSmall":
      return {
        status: "error",
        code: "tooSmall",
        width: inspected.width,
        height: inspected.height,
      };
    default:
      return { status: "error", code: "format" };
  }
}

// A redirect or "not found" thrown by a helper is not a failure of the save.
function rethrowNavigation(error: unknown): void {
  if (
    error instanceof Error &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    /^NEXT_(REDIRECT|HTTP_ERROR_FALLBACK|NOT_FOUND)/.test(
      (error as { digest: string }).digest,
    )
  ) {
    throw error;
  }
}

// Stores a checked image privately as a new file and makes it the picture of
// the draft. Always a new file with its own row: the picture never shares a
// file with a flyer original, which the purge deletes (see the migration
// capture_one_open_run_and_orphans).
async function storeEventImage(
  userId: string,
  event: OwnedEvent,
  bytes: Uint8Array,
  inspected: Extract<ImageInspection, { ok: true }>,
  fileName: string | null,
): Promise<EventImageResult> {
  try {
    const supabase = await createClient();
    const path = `${userId}/${crypto.randomUUID()}.${extensionFor(inspected.type)}`;

    const { error: uploadError } = await supabase.storage
      .from("private-media")
      .upload(path, bytes, { contentType: inspected.type, upsert: false });

    if (uploadError) return { status: "error", code: "failed" };

    // From here on a failure leaves an unused private file behind. The daily
    // purge removes originals nobody uses after 24 hours.
    const { data: asset, error: assetError } = await supabase
      .from("media_assets")
      .insert({
        uploader_id: userId,
        private_object_path: path,
        mime_type: inspected.type,
        original_filename: fileName,
      })
      .select("id")
      .single();

    if (assetError || !asset) return { status: "error", code: "failed" };

    const useId = await createConfirmedEventUse(supabase, {
      assetId: asset.id,
      eventId: event.id,
      altText: null,
    });

    if (!useId || !(await linkEventImage(supabase, userId, event, useId))) {
      return { status: "error", code: "failed" };
    }
  } catch (error) {
    rethrowNavigation(error);

    return { status: "error", code: "failed" };
  }

  revalidatePath(`/organizer/events/${event.id}`, "layout");
  return { status: "ok" };
}

// A chosen file is checked (type by content, size, pixels), stored privately
// and becomes the picture of the draft. Nothing is cropped (Figma: the image
// is shown as it is).
export async function uploadEventImageFile(
  eventId: string,
  formData: FormData,
): Promise<EventImageResult> {
  const { userId, event } = await requireOwnedEvent(
    eventId,
    `/organizer/events/${eventId}/edit/image`,
  );

  const file = formData.get("image");

  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", code: "format" };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const inspected = inspectProfileImage(bytes);

  if (!inspected.ok) {
    return imageError(inspected);
  }

  return storeEventImage(
    userId,
    event,
    bytes,
    inspected,
    safeFileName(file.name),
  );
}

// "Use as event image" on a flyer of the reading (Figma EVT-05g): the flyer
// becomes the picture at once, without a crop. The picture is an own copy of
// the file: the flyer original belongs to the reading and is deleted once the
// event is published or discarded (at the latest 30 days after the last
// change). The same checks as for an upload apply.
export async function adoptFlyerAsEventImage(
  eventId: string,
  assetId: string,
): Promise<EventImageResult> {
  const { userId, event } = await requireOwnedEvent(
    eventId,
    `/organizer/events/${eventId}/edit/image`,
  );

  if (!UUID.test(assetId)) {
    return { status: "error", code: "failed" };
  }

  try {
    const supabase = await createClient();

    // Only a flyer of a reading that belongs to this event; the id from the
    // browser is never taken on its own.
    const { data: runs } = await supabase
      .from("capture_runs")
      .select("id")
      .eq("event_id", event.id);
    const runIds = (runs ?? []).map((run) => run.id);
    const { data: links } = runIds.length
      ? await supabase
          .from("capture_run_flyers")
          .select("asset_id")
          .in("run_id", runIds)
          .eq("asset_id", assetId)
          .limit(1)
      : { data: [] };

    if (!links || links.length === 0) {
      return { status: "error", code: "failed" };
    }

    const { data: asset } = await supabase
      .from("media_assets")
      .select("private_object_path, original_filename")
      .eq("id", assetId)
      .maybeSingle();

    if (!asset) {
      return { status: "error", code: "failed" };
    }

    const { data: blob, error: downloadError } = await supabase.storage
      .from("private-media")
      .download(asset.private_object_path);

    if (downloadError || !blob) {
      return { status: "error", code: "failed" };
    }

    const bytes = new Uint8Array(await blob.arrayBuffer());
    const inspected = inspectProfileImage(bytes);

    if (!inspected.ok) {
      return imageError(inspected);
    }

    return storeEventImage(
      userId,
      event,
      bytes,
      inspected,
      asset.original_filename,
    );
  } catch (error) {
    rethrowNavigation(error);

    return { status: "error", code: "failed" };
  }
}
