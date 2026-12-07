import { describe, expect, it } from "vitest";

import {
  CAPTURE_LIMITS,
  captureHome,
  captureVariant,
  hasCaptureInput,
  inspectFlyer,
  isReading,
  isSlow,
  startErrorFromDb,
  textCounterVisible,
  textTooLong,
} from "../../lib/domain/capture";

// A PNG header with a size, enough for the sniffing and the size reading.
function png(width: number, height: number, extra = 0): Uint8Array {
  const bytes = new Uint8Array(33 + extra);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(bytes.buffer);
  view.setUint32(8, 13);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

describe("captureVariant", () => {
  it("names the sources of a reading", () => {
    expect(captureVariant(1, false)).toBe("flyer");
    expect(captureVariant(3, false)).toBe("flyer");
    expect(captureVariant(0, true)).toBe("text");
    expect(captureVariant(2, true)).toBe("both");
  });
});

describe("input rules", () => {
  it("one of image or text is enough, a blank text is nothing", () => {
    expect(hasCaptureInput(0, "")).toBe(false);
    expect(hasCaptureInput(0, "   \n ")).toBe(false);
    expect(hasCaptureInput(1, "")).toBe(true);
    expect(hasCaptureInput(0, "Fr 20.11.")).toBe(true);
  });

  it("the counter shows from 90 % and the limit is 20,000 characters", () => {
    expect(CAPTURE_LIMITS.textChars).toBe(20_000);
    expect(textCounterVisible(17_999)).toBe(false);
    expect(textCounterVisible(18_000)).toBe(true);
    expect(textTooLong(20_000)).toBe(false);
    expect(textTooLong(20_001)).toBe(true);
  });
});

describe("inspectFlyer", () => {
  it("takes a readable image of any size up to 5 MB", () => {
    expect(inspectFlyer(png(300, 200))).toEqual({
      ok: true,
      type: "image/png",
    });
    expect(inspectFlyer(png(1200, 1600))).toMatchObject({ ok: true });
  });

  it("refuses other formats and unreadable files by content, not by name", () => {
    expect(inspectFlyer(new TextEncoder().encode("%PDF-1.7 programm"))).toEqual(
      {
        ok: false,
        code: "format",
      },
    );
    expect(inspectFlyer(new Uint8Array())).toEqual({
      ok: false,
      code: "format",
    });
    expect(inspectFlyer(png(0, 0))).toEqual({ ok: false, code: "format" });
  });

  it("refuses more than 5 MB and says how big it is", () => {
    const big = png(1000, 1000, 5 * 1024 * 1024);
    expect(inspectFlyer(big)).toEqual({
      ok: false,
      code: "tooBig",
      bytes: big.length,
    });
  });
});

describe("reading state", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  const at = (secondsAgo: number) =>
    new Date(now - secondsAgo * 1000).toISOString();

  it("queued and running are reading, the rest is over", () => {
    expect(isReading("queued")).toBe(true);
    expect(isReading("running")).toBe(true);
    for (const status of ["done", "empty", "failed"] as const) {
      expect(isReading(status)).toBe(false);
    }
  });

  it("becomes slow after 90 seconds, not before", () => {
    expect(isSlow("running", at(89), now)).toBe(false);
    expect(isSlow("running", at(90), now)).toBe(true);
    expect(isSlow("queued", at(300), now)).toBe(true);
  });

  it("a finished run is never slow", () => {
    expect(isSlow("done", at(300), now)).toBe(false);
    expect(isSlow("failed", at(300), now)).toBe(false);
  });

  it("maps the run to the four cards of the start page", () => {
    expect(captureHome("queued", at(5), now)).toBe("running");
    expect(captureHome("running", at(100), now)).toBe("slow");
    expect(captureHome("done", at(5), now)).toBe("ready");
    expect(captureHome("failed", at(5), now)).toBe("failed");
    // Nothing found shares the card of a failed reading.
    expect(captureHome("empty", at(5), now)).toBe("failed");
  });

  it("a date that cannot be read is not slow", () => {
    expect(isSlow("running", "not a date", now)).toBe(false);
  });
});

describe("startErrorFromDb", () => {
  it("reads the DETAIL of create_capture_run", () => {
    expect(startErrorFromDb({ code: "22023", details: "no_input" })).toBe(
      "no_input",
    );
    expect(
      startErrorFromDb({ code: "22023", details: "too_many_images" }),
    ).toBe("too_many_images");
    expect(startErrorFromDb({ code: "22023", details: "asset_invalid" })).toBe(
      "asset_invalid",
    );
    expect(startErrorFromDb({ code: "22023", details: "text_too_long" })).toBe(
      "text_too_long",
    );
    expect(startErrorFromDb({ code: "DK003", details: "run_open" })).toBe(
      "run_open",
    );
  });

  it("the unique index of the open run is the same answer (double click)", () => {
    expect(startErrorFromDb({ code: "23505", details: null })).toBe("run_open");
  });

  it("anything else is a failure", () => {
    expect(startErrorFromDb({ code: "XX000", details: "boom" })).toBe("failed");
    expect(startErrorFromDb({})).toBe("failed");
  });
});
