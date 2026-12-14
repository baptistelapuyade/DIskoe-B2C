import { describe, expect, it } from "vitest";

import {
  assignedOn,
  maskEmail,
  pickAssignable,
  statusText,
} from "../../lib/profile/assignments";

describe("maskEmail", () => {
  it("keeps two characters of a normal local part", () => {
    expect(maskEmail("hallo@areale.example")).toBe("ha***@areale.example");
  });

  it("keeps one character of a short local part", () => {
    expect(maskEmail("ab@areale.example")).toBe("a***@areale.example");
    expect(maskEmail("a@areale.example")).toBe("a***@areale.example");
  });

  it("never returns the full local part", () => {
    for (const local of ["a", "ab", "abc", "abcd", "abcdefgh"]) {
      expect(maskEmail(`${local}@x.example`)).not.toContain(`${local}@`);
    }
  });

  it("shows nothing of a value that is no address", () => {
    expect(maskEmail("no-address")).toBe("***");
    expect(maskEmail("@x.example")).toBe("***");
  });
});

describe("statusText", () => {
  it("separates waiting from signed in", () => {
    expect(statusText("pending")).toEqual({
      label: "Noch nicht angemeldet",
      tone: "info",
    });
    expect(statusText("claimed").label).toBe("Angemeldet");
    expect(statusText("accepted").label).toBe("Angemeldet");
    // The answer "nicht mein Projekt" is shown to the founder as such.
    expect(statusText("declined")).toEqual({
      label: "Rückmeldung: nicht mein Projekt",
      tone: "warning",
    });
  });
});

describe("assignedOn", () => {
  it("writes weekday, day and month in Berlin time", () => {
    // 5 November 2026, 23:30 UTC is already 6 November in Berlin.
    expect(assignedOn("2026-11-05T23:30:00Z")).toBe("Fr, 6.11.");
  });
});

describe("pickAssignable", () => {
  const base = {
    publicationState: "private",
    approved: false,
  };
  const profiles = [
    { id: "1", name: "Freie Areale", slug: "freie-areale", ...base },
    { id: "2", name: "  ", slug: "ohne-name", ...base },
    { id: "3", name: "Schon zugeordnet", slug: "a", ...base },
    { id: "4", name: "Mit Event", slug: "b", ...base },
    {
      id: "5",
      name: "Live",
      slug: "c",
      publicationState: "published",
      approved: true,
    },
    {
      id: "6",
      name: "Freigegeben",
      slug: "d",
      publicationState: "private",
      approved: true,
    },
  ];

  it("offers only private, unapproved, unassigned profiles without event or image", () => {
    expect(
      pickAssignable({
        profiles,
        assignedIds: new Set(["3"]),
        blockedIds: new Set(["4"]),
      }),
    ).toEqual([
      { id: "1", name: "Freie Areale" },
      { id: "2", name: "ohne-name" },
    ]);
  });

  it("offers a profile that waits for its first sign-in again, marked as renewal", () => {
    expect(
      pickAssignable({
        profiles,
        assignedIds: new Set(["3"]),
        pendingIds: new Set(["1"]),
        blockedIds: new Set(["4"]),
      }),
    ).toEqual([
      { id: "1", name: "Freie Areale", renewal: true },
      { id: "2", name: "ohne-name" },
    ]);
  });
});
