import { describe, expect, it } from "vitest";

import { buildResultRows, parseStoredResult } from "@/lib/capture/result";
import type { CaptureResult } from "../../supabase/functions/_shared/capture/schema";

const none = { state: "unanswered" } as const;

function result(fields: Partial<CaptureResult["fields"]>): CaptureResult {
  return {
    version: 1,
    inputs: { flyers: 1, text: false },
    fields: {
      title: none,
      format: none,
      start: none,
      end: none,
      place: none,
      price: none,
      access: none,
      ...fields,
    },
  };
}

function provided<T>(value: T, extra: Record<string, unknown> = {}) {
  return {
    state: "provided" as const,
    value,
    source: "flyer" as const,
    check: false,
    evidence: null,
    alternatives: [],
    ...extra,
  };
}

describe("parseStoredResult", () => {
  it("accepts version 1 and refuses anything else", () => {
    expect(parseStoredResult(result({}))).not.toBeNull();
    expect(parseStoredResult({ version: 2, fields: {} })).toBeNull();
    expect(parseStoredResult(null)).toBeNull();
    expect(parseStoredResult([])).toBeNull();
    expect(parseStoredResult({ version: 1 })).toBeNull();
  });
});

describe("buildResultRows", () => {
  it("always lists nine rows and marks the two never-read rows as missing", () => {
    const { rows } = buildResultRows("de", result({}));

    expect(rows.map((row) => row.key)).toEqual([
      "title",
      "format",
      "start",
      "end",
      "place",
      "price",
      "access",
      "description",
      "atmosphere",
    ]);
    expect(rows.every((row) => row.pill === "missing")).toBe(true);
    expect(rows[3].lines).toEqual(["Nicht gefunden. Das Ende ist freiwillig."]);
    expect(rows[7].lines).toEqual([
      "Nicht gefunden. Brauchen wir vor der Veröffentlichung.",
    ]);
  });

  it("shows found values as suggestions", () => {
    const { rows, conflicts } = buildResultRows(
      "de",
      result({
        title: provided("Zwischen den Boxen"),
        format: provided("club_night"),
        start: provided({ date: "2026-11-20", time: "22:00" }),
        place: provided({
          name: "Nebenraum",
          addressLine: "Hinterhof 12",
          postalCode: "10997",
          city: "Berlin",
        }),
        access: provided({
          kinds: ["door", "online_ticket"],
          onlineTicketUrl: null,
          onlineRegistrationUrl: null,
        }),
      }),
    );

    expect(rows[0]).toMatchObject({
      pill: "suggestion",
      lines: ["Zwischen den Boxen"],
    });
    expect(rows[1].lines).toEqual(["Party/Club"]);
    expect(rows[2].lines).toEqual(["Fr., 20.11.2026 · 22:00 Uhr"]);
    expect(rows[4].lines).toEqual(["Nebenraum, Hinterhof 12, 10997 Berlin"]);
    expect(rows[6].lines).toEqual(["Abendkasse, Online-Ticket"]);
    expect(conflicts).toBe(0);
  });

  it("shows a different time of the same day once, with both sources", () => {
    const { rows, conflicts } = buildResultRows(
      "de",
      result({
        start: provided(
          { date: "2026-11-20", time: "22:00" },
          {
            source: "flyer",
            alternatives: [
              { value: { date: "2026-11-20", time: "23:00" }, source: "text" },
            ],
          },
        ),
      }),
    );

    expect(rows[2]).toMatchObject({
      pill: "check",
      conflict: true,
      lines: ["Fr., 20.11.2026 · Flyer: 22:00 Uhr · Text: 23:00 Uhr"],
    });
    expect(conflicts).toBe(1);
  });

  it("shows both values with their source when other values differ", () => {
    const { rows } = buildResultRows(
      "en",
      result({
        title: provided("A", {
          alternatives: [{ value: "B", source: "text" }],
        }),
      }),
    );

    expect(rows[0].lines).toEqual(["Flyer: A", "Text: B"]);
    expect(rows[0].pill).toBe("check");
  });

  it("shows the quote of a price and asks to check an amount without currency", () => {
    const price = {
      model: "fixed" as const,
      amountMinor: 1200,
      maxAmountMinor: null,
      currency: null,
    };
    const { rows } = buildResultRows(
      "de",
      result({ price: provided(price, { evidence: "12 / 10 ermäßigt" }) }),
    );

    expect(rows[5].pill).toBe("check");
    expect(rows[5].lines).toEqual(["12,00 · Flyer: „12 / 10 ermäßigt“"]);
    // Never a default currency, never "Frei".
    expect(rows[5].lines[0]).not.toMatch(/€|Frei/);
  });

  it("shows a price with its currency", () => {
    const { rows } = buildResultRows(
      "de",
      result({
        price: provided({
          model: "fixed",
          amountMinor: 1200,
          maxAmountMinor: null,
          currency: "EUR",
        }),
      }),
    );

    expect(rows[5]).toMatchObject({ pill: "suggestion", lines: ["12,00 €"] });
  });

  it("shows an unknown end as open and asks to check", () => {
    const { rows } = buildResultRows(
      "de",
      result({ end: { state: "unknown", source: "flyer", check: false } }),
    );

    expect(rows[3]).toMatchObject({
      pill: "check",
      lines: ["Noch nicht festgelegt"],
    });
  });

  it("treats a field missing from the stored object as not found", () => {
    const partial = {
      version: 1,
      inputs: { flyers: 1, text: false },
      fields: {},
    };
    const { rows } = buildResultRows("en", partial as unknown as CaptureResult);

    expect(rows[0]).toMatchObject({ pill: "missing" });
  });
});
