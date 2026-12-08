import { describe, expect, it } from "vitest";

import { basicsSuggestion, withoutUntouched } from "@/lib/capture/suggest";
import type { CaptureResult } from "../../supabase/functions/_shared/capture/schema";

const check = { status: "ok" } as never;

function result(fields: Partial<CaptureResult["fields"]>): CaptureResult {
  return {
    version: 1,
    inputs: { flyers: 1, text: false },
    fields: {
      title: { state: "unanswered" },
      format: { state: "unanswered" },
      start: { state: "unanswered" },
      end: { state: "unanswered" },
      place: { state: "unanswered" },
      price: { state: "unanswered" },
      access: { state: "unanswered" },
      ...fields,
    },
  } as unknown as CaptureResult;
}

function provided(value: string, source: string, alternatives: unknown[] = []) {
  return {
    state: "provided",
    value,
    source,
    check,
    evidence: null,
    alternatives,
  } as never;
}

describe("basicsSuggestion", () => {
  it("takes provided title and format with their source", () => {
    const s = basicsSuggestion(
      result({
        title: provided("Zwischen den Boxen", "flyer"),
        format: provided("party", "flyer"),
      }),
    );

    expect(s.title).toEqual({
      value: "Zwischen den Boxen",
      source: "flyer",
      other: null,
    });
    expect(s.format?.value).toBe("party");
  });

  it("marks a conflict as coming from both and keeps the other value", () => {
    const s = basicsSuggestion(
      result({
        title: provided("Zwischen den Boxen", "flyer", [
          { value: "Zwischen den Boxen Nacht", source: "text" },
        ]),
      }),
    );

    expect(s.title?.source).toBe("both");
    expect(s.title?.other).toEqual({
      value: "Zwischen den Boxen Nacht",
      source: "text",
    });
  });

  it("gives nothing for unanswered or unknown fields", () => {
    const s = basicsSuggestion(result({}));

    expect(s).toEqual({ title: null, format: null });
  });
});

describe("withoutUntouched", () => {
  const suggested = basicsSuggestion(
    result({
      title: provided("Zwischen den Boxen", "flyer"),
      format: provided("party", "flyer"),
    }),
  );

  it("drops a suggestion the organizer did not touch", () => {
    expect(
      withoutUntouched(
        { title: "Zwischen den Boxen", format: "party" },
        suggested,
      ),
    ).toEqual({ title: "", format: "" });
  });

  it("keeps what the organizer changed", () => {
    expect(
      withoutUntouched({ title: "Eigener Titel", format: "party" }, suggested),
    ).toEqual({ title: "Eigener Titel", format: "" });
  });

  it("keeps a value that was typed where no suggestion existed", () => {
    expect(
      withoutUntouched(
        { title: "Eigener Titel" },
        { title: null, format: null },
      ),
    ).toEqual({ title: "Eigener Titel", format: "" });
  });
});
