import { beforeEach, describe, expect, it, vi } from "vitest";

// The suggestions way of step 1 (Welle 2, PR 2a), run against a fake Supabase
// client: the draft is created only on save, the reading is tied to it in the
// same action, and "later" never saves an untouched suggestion. The database
// behaviour itself is covered by test:rls.

const PROFILE = "11111111-1111-4111-8111-111111111111";
const RUN = "33333333-3333-4333-8333-333333333333";
const EVENT = "55555555-5555-4555-8555-555555555555";

const rpc = vi.fn();
const maybeSingle = vi.fn();
const createEventDraft = vi.fn();
const ensureEditableEventDraft = vi.fn();
const loadEventRevision = vi.fn();
const requireOwnedEvent = vi.fn();
const revisionUpdates: Array<Record<string, unknown>> = [];
const eqCalls: Array<[string, unknown]> = [];

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({
  requireOwner: async () => ({ profiles: [{ id: PROFILE }] }),
}));
vi.mock("@/lib/event/draft", () => ({
  createEventDraft: (...args: unknown[]) => createEventDraft(...args),
  ensureEditableEventDraft: (...args: unknown[]) =>
    ensureEditableEventDraft(...args),
  loadEventRevision: (...args: unknown[]) => loadEventRevision(...args),
}));
vi.mock("@/lib/event/load", () => ({
  requireOwnedEvent: (...args: unknown[]) => requireOwnedEvent(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const query = {
      select: () => query,
      eq: (column: string, value: unknown) => {
        eqCalls.push([column, value]);
        return query;
      },
      maybeSingle,
    };

    return {
      rpc,
      auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
      from: (table: string) =>
        table === "event_revisions"
          ? {
              update: (row: Record<string, unknown>) => {
                revisionUpdates.push(row);
                return {
                  eq: () => ({
                    select: async () => ({
                      data: [{ id: "rev-1" }],
                      error: null,
                    }),
                  }),
                };
              },
            }
          : query,
    };
  },
}));

import { saveEventStep } from "@/app/(organizer)/organizer/events/step-actions";

const check = { status: "ok" };
const storedResult = {
  version: 1,
  inputs: { flyers: 1, text: false },
  fields: {
    title: {
      state: "provided",
      value: "Zwischen den Boxen",
      source: "flyer",
      check,
      evidence: null,
      alternatives: [],
    },
    format: {
      state: "provided",
      value: "club_night",
      source: "flyer",
      check,
      evidence: null,
      alternatives: [],
    },
    start: { state: "unanswered" },
    end: { state: "unanswered" },
    place: { state: "unanswered" },
    price: { state: "unanswered" },
    access: { state: "unanswered" },
  },
};

function request(
  intent: "next" | "later",
  input: Record<string, string>,
  captureRunId: string | null = RUN,
) {
  return {
    step: "basics" as const,
    intent,
    eventId: null,
    profileId: PROFILE,
    input,
    ...(captureRunId === null ? {} : { captureRunId }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  eqCalls.length = 0;
  revisionUpdates.length = 0;
  createEventDraft.mockResolvedValue(EVENT);
  rpc.mockResolvedValue({ error: null });
  maybeSingle.mockResolvedValue({ data: { result: storedResult } });
});

describe("saveEventStep on the suggestions way", () => {
  it("creates the draft on 'Passt so' and ties the reading to it", async () => {
    const result = await saveEventStep(
      request("next", { title: "Zwischen den Boxen", format: "club_night" }),
    );

    expect(result.status).toBe("saved");
    expect(createEventDraft).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("link_capture_run_event", {
      p_run_id: RUN,
      p_event_id: EVENT,
    });
  });

  it("keeps the draft when tying the reading fails", async () => {
    rpc.mockResolvedValue({ error: { code: "DK003" } });

    const result = await saveEventStep(
      request("next", { title: "Zwischen den Boxen", format: "club_night" }),
    );

    expect(result.status).toBe("saved");
    expect(createEventDraft).toHaveBeenCalledTimes(1);
  });

  it("does not tie anything without a reading id, or with a malformed one", async () => {
    await saveEventStep(
      request("next", { title: "Eigener Titel", format: "club_night" }, null),
    );
    await saveEventStep(
      request("next", { title: "Eigener Titel", format: "club_night" }, "nope"),
    );

    expect(createEventDraft).toHaveBeenCalledTimes(2);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("on 'later' with untouched suggestions saves no draft and no link", async () => {
    const result = await saveEventStep(
      request("later", { title: "Zwischen den Boxen", format: "club_night" }),
    );

    expect(result).toEqual({ status: "saved", next: "/organizer" });
    expect(createEventDraft).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("on 'later' keeps what the organizer changed and drops the rest", async () => {
    const result = await saveEventStep(
      request("later", { title: "Mein Titel", format: "club_night" }),
    );

    expect(result.status).toBe("saved");
    expect(createEventDraft).toHaveBeenCalledTimes(1);

    const values = createEventDraft.mock.calls[0]?.[3] as {
      format?: unknown;
    };
    const title = createEventDraft.mock.calls[0]?.[4];

    expect(title).toBe("Mein Titel");
    // The untouched format suggestion was not saved.
    expect(values.format ?? "").not.toBe("club_night");
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("reads the reading only for the caller's own profile", async () => {
    await saveEventStep(
      request("later", { title: "Zwischen den Boxen", format: "club_night" }),
    );

    expect(eqCalls).toContainEqual(["id", RUN]);
    expect(eqCalls).toContainEqual(["profile_id", PROFILE]);
  });
});

// The steps "date and time" and "price and access" of an event made from a
// reading (Welle 2, PR 2b): the same rules as step 1.
describe("saveEventStep on the steps 2 and 4 of an event made from a reading", () => {
  const emptyRevision = {
    id: "rev-1",
    title_state: "provided",
    title: "Zwischen den Boxen",
    description_state: "unanswered",
    description: null,
    format_state: "provided",
    primary_format: "club_night",
    start_state: "unanswered",
    start_at: null,
    end_state: "unanswered",
    end_at: null,
    place_state: "unanswered",
    place_name: null,
    address_line: null,
    postal_code: null,
    city: null,
    price_state: "unanswered",
    price_model: null,
    price_amount_minor: null,
    price_max_amount_minor: null,
    price_fee_model: null,
    currency: "EUR",
    access_state: "unanswered",
    access_routes: [],
    atmosphere_state: "unanswered",
    atmosphere_tags: [],
    atmosphere_description: null,
    modules: null,
    event_image_use_id: null,
    confirmed_at: null,
  };
  const timeResult = {
    ...storedResult,
    fields: {
      ...storedResult.fields,
      start: {
        state: "provided",
        value: { date: "2026-11-20", time: "22:00" },
        source: "flyer",
        check: false,
        evidence: null,
        alternatives: [],
      },
      end: { state: "unknown", source: "flyer", check: false },
      price: {
        state: "provided",
        value: {
          model: "fixed",
          amountMinor: 1200,
          maxAmountMinor: null,
          currency: null,
        },
        source: "flyer",
        check: true,
        evidence: "12",
        alternatives: [],
      },
    },
  };

  function event(
    step: "time" | "price",
    intent: "next" | "later",
    input: Record<string, unknown>,
  ) {
    return saveEventStep({
      step,
      intent,
      eventId: EVENT,
      profileId: PROFILE,
      input,
      captureRunId: RUN,
    } as never);
  }

  beforeEach(() => {
    requireOwnedEvent.mockResolvedValue({
      userId: "user-1",
      event: { id: EVENT, draftRevisionId: "rev-1", publishedRevisionId: null },
    });
    loadEventRevision.mockResolvedValue(emptyRevision);
    ensureEditableEventDraft.mockResolvedValue({ revisionId: "rev-1" });
    maybeSingle.mockResolvedValue({ data: { result: timeResult } });
  });

  it("'Passt so' saves the suggestions as shown, with the open end", async () => {
    const result = await event("time", "next", {
      startDate: "2026-11-20",
      startTime: "22:00",
      endUnknown: true,
    });

    expect(result).toEqual({
      status: "saved",
      next: `/organizer/events/${EVENT}/edit/place`,
    });
    expect(revisionUpdates[0]).toMatchObject({
      start_state: "provided",
      end_state: "unknown",
    });
  });

  it("'later' with untouched suggestions saves none of them", async () => {
    await event("time", "later", {
      startDate: "2026-11-20",
      startTime: "22:00",
      endUnknown: true,
    });

    expect(revisionUpdates[0]).toMatchObject({
      start_state: "unanswered",
      start_at: null,
      end_state: "unanswered",
    });
  });

  it("'later' keeps the group the organizer changed", async () => {
    await event("time", "later", {
      startDate: "2026-11-21",
      startTime: "22:00",
      endUnknown: true,
    });

    expect(revisionUpdates[0]).toMatchObject({
      start_state: "provided",
      end_state: "unanswered",
    });
  });

  it("looks the reading up only for this event", async () => {
    await event("time", "later", {
      startDate: "2026-11-20",
      startTime: "22:00",
    });

    expect(eqCalls).toContainEqual(["id", RUN]);
    expect(eqCalls).toContainEqual(["event_id", EVENT]);
  });

  it("refuses 'Passt so' for a price with an amount and no chosen currency", async () => {
    const result = await event("price", "next", {
      priceModel: "fixed",
      priceAmount: "12,00",
      priceCurrency: "",
    });

    expect(result).toEqual({
      status: "invalid",
      errors: { priceCurrency: "currencyMissing" },
    });
    expect(revisionUpdates).toHaveLength(0);
  });

  it("writes the chosen currency with the price", async () => {
    await event("price", "next", {
      priceModel: "fixed",
      priceAmount: "12,00",
      priceCurrency: "CHF",
    });

    expect(revisionUpdates[0]).toMatchObject({
      price_state: "provided",
      price_amount_minor: 1200,
      currency: "CHF",
    });
  });

  it("does not save an amount on 'later' while the currency is open (UX-01)", async () => {
    const result = await event("price", "later", {
      priceModel: "fixed",
      priceAmount: "15,00",
      priceCurrency: "",
    });

    expect(result.status).toBe("saved");
    expect(revisionUpdates[0]).toMatchObject({ price_state: "unanswered" });
    expect(revisionUpdates[0]).not.toHaveProperty("currency");
  });

  it("keeps the stored currency when the step does not send one (manual way)", async () => {
    loadEventRevision.mockResolvedValue({ ...emptyRevision, currency: "GBP" });

    await event("price", "next", { priceModel: "fixed", priceAmount: "12,00" });

    expect(revisionUpdates[0]).toMatchObject({ currency: "GBP" });
  });
});
