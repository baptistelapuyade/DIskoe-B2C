import { describe, expect, it } from "vitest";

import { SUPPORTED_CURRENCIES } from "../../lib/domain/money";
import {
  ACCESS_KINDS as APP_ACCESS_KINDS,
  EVENT_LIMITS,
  PRICE_MODELS,
  PRIMARY_FORMATS as APP_FORMATS,
} from "../../lib/domain/event-publication";
import {
  ACCESS_KINDS,
  CURRENCIES,
  EXTRACTABLE_PRICE_MODELS,
  LIMITS,
  PRIMARY_FORMATS,
  cleanLine,
  cleanUrl,
  isRealDate,
  parseExtraction,
  type ParseContext,
} from "../../supabase/functions/_shared/capture/schema";

// The Edge Function cannot import the app's code, so it repeats the limits
// and enums. This test is the guard against drift.
describe("capture schema stays in step with the app", () => {
  it("uses the same formats, access kinds and limits", () => {
    expect([...PRIMARY_FORMATS]).toEqual([...APP_FORMATS]);
    expect([...ACCESS_KINDS]).toEqual([...APP_ACCESS_KINDS]);
    expect(LIMITS.title).toBe(EVENT_LIMITS.title);
    expect(LIMITS.placeName).toBe(EVENT_LIMITS.placeName);
    expect(LIMITS.addressLine).toBe(EVENT_LIMITS.addressLine);
    expect(LIMITS.postalCode).toBe(EVENT_LIMITS.postalCode);
    expect(LIMITS.city).toBe(EVENT_LIMITS.city);
    expect(LIMITS.url).toBe(EVENT_LIMITS.url);
  });

  it("reports the same currencies the app can show", () => {
    expect([...CURRENCIES]).toEqual([...SUPPORTED_CURRENCIES]);
  });

  it("extracts every price model except unknown", () => {
    expect([...EXTRACTABLE_PRICE_MODELS]).toEqual(
      PRICE_MODELS.filter((model) => model !== "unknown"),
    );
  });
});

const both: ParseContext = {
  flyers: 1,
  sourceText: "Fr 20.11. Einlass 22 Uhr, Eintritt 8 EUR an der Abendkasse",
  today: "2026-11-01",
};
const flyerOnly: ParseContext = {
  flyers: 2,
  sourceText: null,
  today: "2026-11-01",
};
const textOnly: ParseContext = {
  flyers: 0,
  sourceText: both.sourceText,
  today: "2026-11-01",
};

function field(value: unknown, extra: Record<string, unknown> = {}) {
  return {
    value,
    source: "flyer",
    evidence: "x",
    uncertain: false,
    alternatives: [],
    ...extra,
  };
}

describe("parseExtraction", () => {
  it("keeps a clean answer and marks the source", () => {
    const { result, found, dropped } = parseExtraction(
      {
        title: field("Nachtschicht Vol. 3"),
        format: field("club_night"),
        start: field({ date: "2026-11-20", time: "22:00" }),
        end: field({ date: "2026-11-21", time: "04:00" }),
        place: field({
          name: "Keller",
          addressLine: "Hauptstr. 1",
          postalCode: "10115",
          city: "Berlin",
        }),
        price: field({
          model: "fixed",
          amountMinor: 800,
          maxAmountMinor: null,
        }),
        access: field({
          kinds: ["door"],
          onlineTicketUrl: null,
          onlineRegistrationUrl: null,
        }),
      },
      flyerOnly,
    );

    expect(found).toBe(7);
    expect(dropped).toEqual([]);
    expect(result.version).toBe(1);
    expect(result.inputs).toEqual({ flyers: 2, text: false });
    const title = result.fields.title;
    expect(title.state === "provided" && title.source).toBe("flyer");
    expect(title.state === "provided" && title.check).toBe(false);
  });

  it("treats a missing field as unanswered, never as an empty value", () => {
    const { result, found } = parseExtraction(
      {
        title: field("Nachtschicht"),
        price: field(null),
        place: { value: null },
      },
      flyerOnly,
    );

    expect(found).toBe(1);
    expect(result.fields.price).toEqual({ state: "unanswered" });
    expect(result.fields.place).toEqual({ state: "unanswered" });
    expect(result.fields.access).toEqual({ state: "unanswered" });
  });

  it("returns nothing found for junk answers", () => {
    for (const junk of [
      null,
      undefined,
      "text",
      42,
      [],
      {},
      { title: "Nachtschicht" },
    ]) {
      expect(parseExtraction(junk, flyerOnly).found).toBe(0);
    }
  });

  describe("source", () => {
    it("is the only input kind whatever the model says", () => {
      const a = parseExtraction(
        { title: field("A", { source: "text" }) },
        flyerOnly,
      );
      const b = parseExtraction(
        { title: field("A", { source: "flyer" }) },
        textOnly,
      );
      expect(
        a.result.fields.title.state === "provided" &&
          a.result.fields.title.source,
      ).toBe("flyer");
      expect(
        b.result.fields.title.state === "provided" &&
          b.result.fields.title.source,
      ).toBe("text");
    });

    it("must be one of the three with both inputs", () => {
      const ok = parseExtraction(
        { title: field("A", { source: "both" }) },
        both,
      );
      const bad = parseExtraction(
        { title: field("A", { source: "web" }) },
        both,
      );
      expect(ok.found).toBe(1);
      expect(bad.found).toBe(0);
      expect(bad.dropped).toEqual(["title"]);
    });
  });

  describe("text and quotes", () => {
    it("trusts a quote that is in the text", () => {
      const { result } = parseExtraction(
        {
          price: field(
            { model: "fixed", amountMinor: 800, currency: "EUR" },
            { source: "text", evidence: "Eintritt 8 EUR an der Abendkasse" },
          ),
        },
        textOnly,
      );
      const price = result.fields.price;
      expect(price.state === "provided" && price.check).toBe(false);
    });

    it("asks for a check when the quote is not in the text", () => {
      const { result } = parseExtraction(
        {
          price: field(
            { model: "fixed", amountMinor: 800 },
            { source: "text", evidence: "Eintritt 5 EUR" },
          ),
        },
        textOnly,
      );
      const price = result.fields.price;
      expect(price.state === "provided" && price.check).toBe(true);
    });

    it("asks for a check when there is no quote at all", () => {
      const { result } = parseExtraction(
        { title: field("X", { source: "text", evidence: null }) },
        textOnly,
      );
      const title = result.fields.title;
      expect(title.state === "provided" && title.check).toBe(true);
    });
  });

  describe("values", () => {
    it("drops a title that is too long instead of cutting it", () => {
      const { result, dropped } = parseExtraction(
        { title: field("a".repeat(LIMITS.title + 1)) },
        flyerOnly,
      );
      expect(result.fields.title).toEqual({ state: "unanswered" });
      expect(dropped).toEqual(["title"]);
    });

    it("cleans control characters and white space", () => {
      expect(cleanLine("  Nacht\u0000schicht \n\n Vol.\t3 ", 50)).toBe(
        "Nacht schicht Vol. 3",
      );
      expect(cleanLine("   ", 50)).toBeNull();
      expect(cleanLine(5, 50)).toBeNull();
    });

    it("has no format called anything else", () => {
      const { dropped } = parseExtraction(
        { format: field("workshop") },
        flyerOnly,
      );
      expect(dropped).toEqual(["format"]);
    });

    it("rejects impossible dates and times", () => {
      expect(isRealDate("2026-02-29")).toBe(false);
      expect(isRealDate("2028-02-29")).toBe(true);
      expect(isRealDate("26-11-20")).toBe(false);
      for (const start of [
        { date: "2026-13-01", time: "20:00" },
        { date: "2026-11-20", time: "25:00" },
        { date: "2026-11-20", time: "8pm" },
        "2026-11-20",
      ]) {
        expect(
          parseExtraction({ start: field(start) }, flyerOnly).dropped,
        ).toEqual(["start"]);
      }
    });

    it("allows a date without a time", () => {
      const { result } = parseExtraction(
        { start: field({ date: "2026-11-20", time: null }) },
        flyerOnly,
      );
      const start = result.fields.start;
      expect(start.state === "provided" && start.value).toEqual({
        date: "2026-11-20",
        time: null,
      });
    });

    it("flags a start in the past", () => {
      const { result } = parseExtraction(
        { start: field({ date: "2026-10-01", time: "20:00" }) },
        flyerOnly,
      );
      const start = result.fields.start;
      expect(start.state === "provided" && start.check).toBe(true);
    });

    it("passes on the model's own doubt", () => {
      const { result } = parseExtraction(
        { title: field("Nachtschicht", { uncertain: true }) },
        flyerOnly,
      );
      const title = result.fields.title;
      expect(title.state === "provided" && title.check).toBe(true);
    });
  });

  describe("end", () => {
    const start = field({ date: "2026-11-20", time: "22:00" });

    it("moves a time after midnight to the next day and flags it", () => {
      const { result } = parseExtraction(
        { start, end: field({ date: "2026-11-20", time: "04:00" }) },
        flyerOnly,
      );
      const end = result.fields.end;
      expect(end.state === "provided" && end.value).toEqual({
        date: "2026-11-21",
        time: "04:00",
      });
      expect(end.state === "provided" && end.check).toBe(true);
    });

    it("drops an end before the start day", () => {
      const { result, dropped } = parseExtraction(
        { start, end: field({ date: "2026-11-19", time: "04:00" }) },
        flyerOnly,
      );
      expect(result.fields.end).toEqual({ state: "unanswered" });
      expect(dropped).toContain("end");
    });

    it("keeps an end on the same day when it is later", () => {
      const { result } = parseExtraction(
        { start, end: field({ date: "2026-11-20", time: "23:30" }) },
        flyerOnly,
      );
      const end = result.fields.end;
      expect(end.state === "provided" && end.value.date).toBe("2026-11-20");
      expect(end.state === "provided" && end.check).toBe(false);
    });

    it("knows an open end as unknown, not as empty", () => {
      const { result, found } = parseExtraction(
        {
          end: {
            value: null,
            source: "flyer",
            evidence: "bis open end",
            uncertain: false,
            openEnd: true,
          },
        },
        flyerOnly,
      );
      expect(result.fields.end).toEqual({
        state: "unknown",
        source: "flyer",
        check: false,
      });
      expect(found).toBe(1);
    });

    it("does not read openEnd=false as an open end", () => {
      const { result } = parseExtraction(
        {
          end: {
            value: null,
            source: "flyer",
            uncertain: false,
            openEnd: false,
          },
        },
        flyerOnly,
      );
      expect(result.fields.end).toEqual({ state: "unanswered" });
    });
  });

  describe("price", () => {
    const price = (value: unknown) =>
      parseExtraction({ price: field(value) }, flyerOnly).result.fields.price;

    describe("currency", () => {
      const provided = (value: unknown) => {
        const result = price(value);
        if (result.state !== "provided") throw new Error("not provided");
        return result;
      };

      it("keeps a listed currency and does not ask for a check", () => {
        const result = provided({
          model: "fixed",
          amountMinor: 1000,
          currency: "GBP",
        });
        expect(result.value.currency).toBe("GBP");
        expect(result.check).toBe(false);
      });

      it("reads the code in lower case and with spaces", () => {
        const result = provided({
          model: "range",
          amountMinor: 800,
          maxAmountMinor: 1500,
          currency: " chf ",
        });
        expect(result.value.currency).toBe("CHF");
      });

      it("flags an amount without a currency and never fills one in", () => {
        for (const given of [undefined, null, ""]) {
          const result = provided({
            model: "fixed",
            amountMinor: 1000,
            currency: given,
          });
          expect(result.value.currency).toBeNull();
          expect(result.check).toBe(true);
        }
      });

      it("drops the price for a currency that is not on the list", () => {
        // JPY has no minor unit: the amount would be wrong by 100.
        for (const code of ["JPY", "XYZ", "US$", "€", "EURO", 5]) {
          expect(
            price({ model: "fixed", amountMinor: 1000, currency: code }).state,
          ).toBe("unanswered");
        }
      });

      it("keeps free and donation without a currency, and refuses one", () => {
        for (const model of ["free", "donation"]) {
          const result = provided({ model, currency: null });
          expect(result.value.currency).toBeNull();
          expect(result.check).toBe(false);
          expect(price({ model, currency: "EUR" }).state).toBe("unanswered");
        }
      });

      it("applies to alternatives too", () => {
        const { result } = parseExtraction(
          {
            price: field(
              { model: "fixed", amountMinor: 1000, currency: "EUR" },
              {
                alternatives: [
                  {
                    value: {
                      model: "fixed",
                      amountMinor: 1000,
                      currency: "USD",
                    },
                    source: "flyer",
                  },
                ],
              },
            ),
          },
          flyerOnly,
        );
        const found = result.fields.price;
        expect(found.state === "provided" && found.alternatives).toHaveLength(
          1,
        );
      });
    });

    it("accepts the six models with the right amounts", () => {
      expect(
        price({ model: "free", amountMinor: null, maxAmountMinor: null }).state,
      ).toBe("provided");
      expect(price({ model: "donation" }).state).toBe("provided");
      expect(price({ model: "fixed", amountMinor: 1250 }).state).toBe(
        "provided",
      );
      expect(price({ model: "from_price", amountMinor: 500 }).state).toBe(
        "provided",
      );
      expect(price({ model: "min_donation", amountMinor: 500 }).state).toBe(
        "provided",
      );
      expect(
        price({ model: "range", amountMinor: 800, maxAmountMinor: 1500 }).state,
      ).toBe("provided");
    });

    it("never turns a missing amount into free or 0", () => {
      expect(price({ model: "fixed" }).state).toBe("unanswered");
      expect(price({ model: "fixed", amountMinor: 0 }).state).toBe(
        "unanswered",
      );
      expect(price({ model: "fixed", amountMinor: null }).state).toBe(
        "unanswered",
      );
    });

    it("refuses floats, negatives and absurd amounts", () => {
      expect(price({ model: "fixed", amountMinor: 12.5 }).state).toBe(
        "unanswered",
      );
      expect(price({ model: "fixed", amountMinor: -100 }).state).toBe(
        "unanswered",
      );
      expect(price({ model: "fixed", amountMinor: 1e12 }).state).toBe(
        "unanswered",
      );
      expect(price({ model: "fixed", amountMinor: "1250" }).state).toBe(
        "unanswered",
      );
    });

    it("refuses contradictions", () => {
      expect(price({ model: "free", amountMinor: 500 }).state).toBe(
        "unanswered",
      );
      expect(
        price({ model: "range", amountMinor: 1500, maxAmountMinor: 800 }).state,
      ).toBe("unanswered");
      expect(price({ model: "range", amountMinor: 800 }).state).toBe(
        "unanswered",
      );
      expect(
        price({ model: "fixed", amountMinor: 800, maxAmountMinor: 900 }).state,
      ).toBe("unanswered");
    });

    it("does not extract the model unknown", () => {
      expect(price({ model: "unknown" }).state).toBe("unanswered");
    });
  });

  describe("access and links", () => {
    const access = (value: unknown) =>
      parseExtraction({ access: field(value) }, flyerOnly).result.fields.access;

    it("keeps kinds once and in order", () => {
      const result = access({
        kinds: ["door", "online_ticket", "door"],
        onlineTicketUrl: "https://tickets.example.org/e/1",
      });
      expect(result.state === "provided" && result.value.kinds).toEqual([
        "door",
        "online_ticket",
      ]);
    });

    it("keeps a link only next to its own kind", () => {
      const result = access({
        kinds: ["door"],
        onlineTicketUrl: "https://tickets.example.org/e/1",
      });
      expect(
        result.state === "provided" && result.value.onlineTicketUrl,
      ).toBeNull();
    });

    it("refuses an empty or unknown kind list", () => {
      expect(access({ kinds: [] }).state).toBe("unanswered");
      expect(access({ kinds: ["vip"] }).state).toBe("unanswered");
      expect(access({ kinds: "door" }).state).toBe("unanswered");
    });

    it("refuses a given link that is not a usable https link", () => {
      for (const url of [
        "http://tickets.example.org",
        "javascript:alert(1)",
        "tickets.example.org",
        "https://user:pw@tickets.example.org",
        "https://localhost/x",
        "data:text/html,hi",
      ]) {
        expect(
          access({ kinds: ["online_ticket"], onlineTicketUrl: url }).state,
        ).toBe("unanswered");
      }
    });

    it("cleanUrl accepts https with a host that has a dot", () => {
      expect(cleanUrl("https://tickets.example.org/e/1?a=b")).toBe(
        "https://tickets.example.org/e/1?a=b",
      );
      expect(cleanUrl("https://" + "a".repeat(300) + ".org")).toBeNull();
    });
  });

  describe("place", () => {
    const place = (value: unknown) =>
      parseExtraction({ place: field(value) }, flyerOnly).result.fields.place;

    it("accepts partial places", () => {
      const result = place({
        name: "Keller",
        addressLine: null,
        postalCode: null,
        city: "Berlin",
      });
      expect(result.state === "provided" && result.value).toEqual({
        name: "Keller",
        addressLine: null,
        postalCode: null,
        city: "Berlin",
      });
    });

    it("refuses a place without any part or with an unusable part", () => {
      expect(
        place({ name: null, addressLine: null, postalCode: null, city: null })
          .state,
      ).toBe("unanswered");
      expect(place({ name: "Keller", city: "x".repeat(81) }).state).toBe(
        "unanswered",
      );
      expect(place({ name: 5 }).state).toBe("unanswered");
    });
  });

  describe("alternatives (flyer and text disagree)", () => {
    it("keeps a different second reading and asks for a check", () => {
      const { result } = parseExtraction(
        {
          start: field(
            { date: "2026-11-20", time: "22:00" },
            {
              source: "flyer",
              alternatives: [
                {
                  value: { date: "2026-11-20", time: "23:00" },
                  source: "text",
                },
              ],
            },
          ),
        },
        both,
      );
      const start = result.fields.start;
      expect(start.state === "provided" && start.alternatives).toEqual([
        { value: { date: "2026-11-20", time: "23:00" }, source: "text" },
      ]);
      expect(start.state === "provided" && start.check).toBe(true);
    });

    it("ignores an alternative equal to the value or invalid", () => {
      const { result } = parseExtraction(
        {
          start: field(
            { date: "2026-11-20", time: "22:00" },
            {
              alternatives: [
                {
                  value: { date: "2026-11-20", time: "22:00" },
                  source: "text",
                },
                { value: { date: "nope" }, source: "text" },
              ],
            },
          ),
        },
        both,
      );
      const start = result.fields.start;
      expect(start.state === "provided" && start.alternatives).toEqual([]);
      expect(start.state === "provided" && start.check).toBe(false);
    });
  });

  it("never carries a field the form does not know", () => {
    const { result } = parseExtraction(
      {
        title: field("A"),
        description: field("Eine lange Beschreibung"),
        atmosphere: field("Gemütlich"),
        eventImage: field("https://x.example.org/a.jpg"),
      },
      flyerOnly,
    );
    expect(Object.keys(result.fields).sort()).toEqual([
      "access",
      "end",
      "format",
      "place",
      "price",
      "start",
      "title",
    ]);
    expect(JSON.stringify(result)).not.toContain("Beschreibung");
  });
});
