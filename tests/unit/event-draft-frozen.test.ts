import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import type { Database } from "@/lib/db/types";
import type { EventRevisionRow } from "@/lib/event/values";
import { ensureEditableEventDraft, type EventState } from "@/lib/event/draft";

// A tiny stand-in for the Supabase query builder: each call chain ends in a
// promise-like that resolves to what the test set up for that table.
type Setup = {
  revision: EventRevisionRow | null;
  audit: { action: string }[];
};

function fakeClient(setup: Setup) {
  const inserted: Record<string, unknown>[] = [];
  const pointed: string[] = [];

  function chain(table: string, op: "select" | "insert" | "update") {
    const result = () => {
      if (op === "insert") return { data: { id: "new-rev" }, error: null };
      if (op === "update") return { data: [{ id: "e1" }], error: null };
      if (table === "event_revisions")
        return { data: setup.revision, error: null };
      return { data: setup.audit, error: null };
    };
    const builder: Record<string, unknown> = {};
    for (const name of [
      "eq",
      "in",
      "order",
      "limit",
      "select",
      "single",
      "maybeSingle",
    ]) {
      builder[name] = () => builder;
    }
    builder.then = (resolve: (value: unknown) => unknown) => resolve(result());
    return builder;
  }

  const client = {
    from(table: string) {
      return {
        select: () => chain(table, "select"),
        insert: (row: Record<string, unknown>) => {
          inserted.push(row);
          return chain(table, "insert");
        },
        update: (row: Record<string, unknown>) => {
          if ("draft_revision_id" in row) {
            pointed.push(String(row.draft_revision_id));
          }
          return chain(table, "update");
        },
      };
    },
  };

  return {
    client: client as unknown as SupabaseClient<Database>,
    inserted,
    pointed,
  };
}

const EVENT: EventState = {
  id: "e1",
  organizerId: "p1",
  slug: "e",
  draftRevisionId: "rev-1",
  firstApprovedRevisionId: null,
  publishedRevisionId: null,
  stateVersion: 1,
  publicStatus: "scheduled",
};

const REVISION: EventRevisionRow = {
  id: "rev-1",
  title_state: "provided",
  title: "Nacht",
  description_state: "unanswered",
  description: null,
  format_state: "unanswered",
  primary_format: null,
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
  currency: null,
  access_state: "unanswered",
  access_routes: [],
  atmosphere_state: "unanswered",
  atmosphere_tags: [],
  atmosphere_description: null,
  modules: null,
  event_image_use_id: null,
  confirmed_at: null,
};

describe("ensureEditableEventDraft", () => {
  it("edits a private draft in place", async () => {
    const { client, inserted } = fakeClient({ revision: REVISION, audit: [] });

    const result = await ensureEditableEventDraft(client, "u1", EVENT);

    expect(result).toEqual({ revisionId: "rev-1", created: false });
    expect(inserted).toHaveLength(0);
  });

  it("copies a draft that was handed in for review (the question lets go)", async () => {
    const { client, inserted, pointed } = fakeClient({
      revision: REVISION,
      audit: [{ action: "submit_for_review" }],
    });

    const result = await ensureEditableEventDraft(client, "u1", EVENT);

    expect(result).toEqual({ revisionId: "new-rev", created: true });
    expect(inserted).toHaveLength(1);
    expect(pointed).toEqual(["new-rev"]);
  });

  it("edits a draft in place again after the owner withdrew it", async () => {
    const { client, inserted } = fakeClient({
      revision: REVISION,
      audit: [{ action: "withdraw" }],
    });

    const result = await ensureEditableEventDraft(client, "u1", EVENT);

    expect(result.created).toBe(false);
    expect(inserted).toHaveLength(0);
  });

  it("copies a confirmed draft", async () => {
    const { client, inserted } = fakeClient({
      revision: { ...REVISION, confirmed_at: "2026-11-27T10:00:00Z" },
      audit: [],
    });

    const result = await ensureEditableEventDraft(client, "u1", EVENT);

    expect(result.created).toBe(true);
    expect(inserted).toHaveLength(1);
  });
});
