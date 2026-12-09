import { describe, expect, it } from "vitest";

import { safeBack } from "@/lib/capture/back";
import { sameFieldValue } from "@/lib/capture/groups";
import {
  groupViews,
  pendingSuggestions,
  stepSuggestions,
  withoutUntouchedGroups,
} from "@/lib/capture/step-suggest";
import { EMPTY_FORM_VALUES } from "@/lib/event/values";
import type { CaptureResult } from "../../supabase/functions/_shared/capture/schema";

const unanswered = { state: "unanswered" } as const;

function result(fields: Record<string, unknown>): CaptureResult {
  return {
    version: 1,
    inputs: { flyers: 1, text: false },
    fields: {
      title: unanswered,
      format: unanswered,
      start: unanswered,
      end: unanswered,
      place: unanswered,
      price: unanswered,
      access: unanswered,
      ...fields,
    },
  } as unknown as CaptureResult;
}

function provided(
  value: unknown,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    state: "provided",
    value,
    source: "flyer",
    check: false,
    evidence: null,
    alternatives: [],
    ...extra,
  };
}

const flyer = result({
  start: provided({ date: "2026-11-20", time: "22:00" }),
  end: { state: "unknown", source: "flyer", check: false },
  price: provided(
    {
      model: "fixed",
      amountMinor: 1200,
      maxAmountMinor: null,
      currency: "EUR",
    },
    { check: true, evidence: "12 / 10 ermäßigt" },
  ),
  access: provided({
    kinds: ["door", "online_ticket"],
    onlineTicketUrl: null,
    onlineRegistrationUrl: null,
  }),
});

describe("stepSuggestions: date and time", () => {
  it("suggests the beginning, and 'open end' as a checked box with no date", () => {
    const [start, end] = stepSuggestions("de", "time", flyer);

    expect(start).toMatchObject({
      key: "start",
      input: { startDate: "2026-11-20", startTime: "22:00" },
    });
    expect(end).toMatchObject({
      key: "end",
      endOpen: true,
      input: { endUnknown: true },
    });
  });

  it("gives nothing for a field the reading did not find", () => {
    expect(stepSuggestions("de", "time", result({}))).toEqual([]);
  });

  it("keeps the other source's value when flyer and text differ", () => {
    const [start] = stepSuggestions(
      "de",
      "time",
      result({
        start: provided(
          { date: "2026-11-20", time: "22:00" },
          {
            alternatives: [
              { value: { date: "2026-11-20", time: "23:00" }, source: "text" },
            ],
          },
        ),
      }),
    );

    expect(start?.source).toBe("both");
    expect(start?.other).toEqual({
      source: "text",
      text: "Fr., 20.11.2026 · 23:00 Uhr",
    });
  });
});

describe("stepSuggestions: price and access", () => {
  it("suggests the ways in and the price with its currency", () => {
    const [access, price] = stepSuggestions("de", "price", flyer);

    expect(access?.input).toEqual({
      accessKinds: ["door", "online_ticket"],
      onlineTicketUrl: "",
      onlineRegistrationUrl: "",
    });
    expect(access?.linkMissing).toBe(true);
    expect(price?.input).toMatchObject({
      priceModel: "fixed",
      priceAmount: "12,00",
      priceCurrency: "EUR",
    });
    expect(price?.check).toBe(true);
  });

  it("never fills in a currency that was not read (UX-01)", () => {
    const [price] = stepSuggestions(
      "de",
      "price",
      result({
        price: provided(
          {
            model: "fixed",
            amountMinor: 1200,
            maxAmountMinor: null,
            currency: null,
          },
          { evidence: "12" },
        ),
      }),
    );

    expect(price?.input.priceCurrency).toBe("");
    expect(price?.currencyUnclear).toBe(true);
    expect(price?.check).toBe(true);
    expect(price?.amountText).toBeNull();
  });
});

describe("stepSuggestions: place", () => {
  const found = result({
    place: provided(
      {
        name: "Club Nebenraum",
        addressLine: "Hinterhof 4",
        postalCode: "10115",
        city: "Berlin",
      },
      { check: true },
    ),
  });

  it("suggests the four parts as one group", () => {
    const [place, ...rest] = stepSuggestions("de", "place", found);

    expect(rest).toHaveLength(0);
    expect(place).toMatchObject({
      key: "place",
      source: "flyer",
      check: true,
      input: {
        placeName: "Club Nebenraum",
        addressLine: "Hinterhof 4",
        postalCode: "10115",
        city: "Berlin",
      },
    });
  });

  it("leaves a part empty that the material does not give (UX-01)", () => {
    const [place] = stepSuggestions(
      "de",
      "place",
      result({
        place: provided({
          name: "Club Nebenraum",
          addressLine: null,
          postalCode: null,
          city: "Berlin",
        }),
      }),
    );

    expect(place.input).toEqual({
      placeName: "Club Nebenraum",
      addressLine: "",
      postalCode: "",
      city: "Berlin",
    });
  });

  it("gives nothing when the reading found no place", () => {
    expect(stepSuggestions("de", "place", result({}))).toEqual([]);
    expect(
      stepSuggestions(
        "de",
        "place",
        result({ place: { state: "unknown", source: "flyer", check: false } }),
      ),
    ).toEqual([]);
  });

  it("shows the other source's place when flyer and text differ", () => {
    const [place] = stepSuggestions(
      "de",
      "place",
      result({
        place: provided(
          {
            name: "Club Nebenraum",
            addressLine: null,
            postalCode: null,
            city: null,
          },
          {
            alternatives: [
              {
                source: "text",
                value: {
                  name: "Galerie Hof",
                  addressLine: "Weg 1",
                  postalCode: "10999",
                  city: "Berlin",
                },
              },
            ],
          },
        ),
      }),
    );

    expect(place.source).toBe("both");
    expect(groupViews("de", [place]).place?.other).toContain(
      "Galerie Hof, Weg 1, 10999 Berlin",
    );
  });

  it("offers it only while the draft holds no part of the place", () => {
    const all = stepSuggestions("de", "place", found);

    expect(pendingSuggestions(all, EMPTY_FORM_VALUES)).toHaveLength(1);
    expect(
      pendingSuggestions(all, { ...EMPTY_FORM_VALUES, city: "Hamburg" }),
    ).toHaveLength(0);
  });

  it("'Später weitermachen' keeps only what the organizer changed", () => {
    const all = stepSuggestions("de", "place", found);
    const untouched = {
      placeName: "Club Nebenraum",
      addressLine: "Hinterhof 4",
      postalCode: "10115",
      city: "Berlin",
    };

    expect(
      withoutUntouchedGroups(untouched, EMPTY_FORM_VALUES, all),
    ).toMatchObject({
      placeName: "",
      addressLine: "",
      postalCode: "",
      city: "",
    });
    expect(
      withoutUntouchedGroups(
        { ...untouched, city: "Potsdam" },
        EMPTY_FORM_VALUES,
        all,
      ),
    ).toMatchObject({ city: "Potsdam", placeName: "Club Nebenraum" });
  });
});

describe("pendingSuggestions", () => {
  const all = stepSuggestions("de", "time", flyer);

  it("offers a group only while the draft holds nothing of it", () => {
    expect(
      pendingSuggestions(all, EMPTY_FORM_VALUES).map((g) => g.key),
    ).toEqual(["start", "end"]);
    expect(
      pendingSuggestions(all, {
        ...EMPTY_FORM_VALUES,
        startDate: "2026-11-21",
      }).map((g) => g.key),
    ).toEqual(["end"]);
    expect(
      pendingSuggestions(all, { ...EMPTY_FORM_VALUES, endUnknown: true }).map(
        (g) => g.key,
      ),
    ).toEqual(["start"]);
  });

  it("does not count the stored default currency as an answer", () => {
    const price = stepSuggestions("de", "price", flyer);

    expect(
      pendingSuggestions(price, { ...EMPTY_FORM_VALUES, priceCurrency: "EUR" })
        .map((g) => g.key)
        .sort(),
    ).toEqual(["access", "price"]);
  });
});

describe("withoutUntouchedGroups ('Später weitermachen')", () => {
  const all = stepSuggestions("de", "time", flyer);

  it("drops a group that still holds its suggestion", () => {
    const next = withoutUntouchedGroups(
      {
        startDate: "2026-11-20",
        startTime: "22:00",
        endUnknown: true,
        endDate: "",
        endTime: "",
      },
      EMPTY_FORM_VALUES,
      all,
    );

    expect(next).toMatchObject({
      startDate: "",
      startTime: "",
      endUnknown: false,
    });
  });

  it("keeps a group the organizer changed and drops the other", () => {
    const next = withoutUntouchedGroups(
      {
        startDate: "2026-11-21",
        startTime: "22:00",
        endUnknown: true,
        endDate: "",
        endTime: "",
      },
      EMPTY_FORM_VALUES,
      all,
    );

    expect(next).toMatchObject({
      startDate: "2026-11-21",
      startTime: "22:00",
      endUnknown: false,
    });
  });

  it("leaves a group alone that the draft already holds", () => {
    const saved = {
      ...EMPTY_FORM_VALUES,
      startDate: "2026-11-20",
      startTime: "22:00",
    };
    const next = withoutUntouchedGroups(
      { startDate: "2026-11-20", startTime: "22:00" },
      saved,
      all,
    );

    expect(next).toMatchObject({ startDate: "2026-11-20", startTime: "22:00" });
  });
});

describe("groupViews", () => {
  it("quotes the price and says what was taken when the reading is unsure", () => {
    const views = groupViews("de", stepSuggestions("de", "price", flyer));

    expect(views.price?.note).toBe(
      "Auf dem Flyer steht „12 / 10 ermäßigt“. Wir haben 12,00 € genommen. Bitte prüfen.",
    );
    expect(views.access?.linkNote).toBe(
      "Auf dem Flyer stand keine Adresse. Ohne Link können wir das Event nicht veröffentlichen.",
    );
  });

  it("asks for the currency instead of quoting when none was read", () => {
    const views = groupViews(
      "en",
      stepSuggestions(
        "en",
        "price",
        result({
          price: provided(
            {
              model: "fixed",
              amountMinor: 1200,
              maxAmountMinor: null,
              currency: null,
            },
            { evidence: "12" },
          ),
        }),
      ),
    );

    expect(views.price?.note).toBe(
      "The flyer says “12” but no currency. Choose one.",
    );
    expect(views.price?.currencyOpen).toBe(true);
  });

  it("says the end is open without quoting what the flyer said", () => {
    const views = groupViews("de", stepSuggestions("de", "time", flyer));

    expect(views.end?.note).toBe(
      "Auf dem Flyer steht, dass das Ende offen ist. Wir haben kein Ende eingetragen.",
    );
  });

  it("marks only the open end, so the screen shows no pill for it", () => {
    const views = groupViews("de", stepSuggestions("de", "time", flyer));

    expect(views.end?.endOpen).toBe(true);
    expect(views.start?.endOpen).toBe(false);
  });
});

describe("sameFieldValue", () => {
  it("treats empty text, false and an empty list as the same nothing", () => {
    expect(sameFieldValue("", undefined)).toBe(true);
    expect(sameFieldValue(false, undefined)).toBe(true);
    expect(sameFieldValue([], undefined)).toBe(true);
    expect(sameFieldValue("a", "")).toBe(false);
  });

  it("compares lists without order", () => {
    expect(
      sameFieldValue(["door", "online_ticket"], ["online_ticket", "door"]),
    ).toBe(true);
    expect(sameFieldValue(["door"], ["door", "online_ticket"])).toBe(false);
  });
});

describe("safeBack", () => {
  const profile = "11111111-1111-4111-8111-111111111111";

  it("accepts a path inside the organizer area", () => {
    expect(
      safeBack(`/organizer/events/new/suggestions?profile=${profile}`, "/x"),
    ).toBe(`/organizer/events/new/suggestions?profile=${profile}`);
    expect(safeBack("/organizer/events/abc/edit/time", "/x")).toBe(
      "/organizer/events/abc/edit/time",
    );
  });

  it("falls back for anything else", () => {
    for (const bad of [
      "https://evil.example/organizer/x",
      "//evil.example",
      "/organizer//evil.example",
      "/login",
      "/organizer/x?next=https://evil.example",
      undefined,
    ]) {
      expect(safeBack(bad, "/x")).toBe("/x");
    }
  });
});
