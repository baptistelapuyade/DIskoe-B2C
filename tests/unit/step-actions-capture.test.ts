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
const eqCalls: Array<[string, unknown]> = [];

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({
  requireOwner: async () => ({ profiles: [{ id: PROFILE }] }),
}));
vi.mock("@/lib/event/draft", () => ({
  createEventDraft: (...args: unknown[]) => createEventDraft(...args),
  ensureEditableEventDraft: vi.fn(),
  loadEventRevision: vi.fn(),
}));
vi.mock("@/lib/event/load", () => ({ requireOwnedEvent: vi.fn() }));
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
      from: () => query,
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
      request(
        "next",
        { title: "Eigener Titel", format: "club_night" },
        null,
      ),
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
