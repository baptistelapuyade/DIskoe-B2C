import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CaptureInputForm } from "../../components/capture/input-form";
import {
  CaptureEmptyScreen,
  CaptureFailedScreen,
  CaptureReadingScreen,
  CaptureResultScreen,
  CaptureStartScreen,
} from "../../components/capture/screens";
import type { OpenCaptureRun } from "../../lib/capture/load";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
}));

// Renders the screens of Figma EVT-00a to 00f and the input EVT-00b and checks
// the copy (catalog texts), where the buttons lead and which of the frames have
// a progress bar. Interactions (upload, start) are covered by the Playwright
// specs; they need the database.

const run = (over: Partial<OpenCaptureRun> = {}): OpenCaptureRun => ({
  id: "11111111-1111-4111-8111-111111111111",
  status: "running",
  createdAt: "2026-12-07T12:00:00Z",
  errorCode: null,
  sourceText: null,
  variant: "flyer",
  flyers: [
    {
      assetId: "a1",
      fileName: "flyer-zwischen-den-boxen.jpg",
      url: "https://storage.example.test/flyer.jpg",
    },
  ],
  result: null,
  ...over,
});

const props = (over: Partial<OpenCaptureRun> = {}, first = true) => ({
  lang: "de" as const,
  profileId: "p1",
  first,
  run: run(over),
});

const hrefs = (html: string) =>
  [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

describe("CaptureStartScreen", () => {
  it("EVT-00a: two ways, with the progress bar for the first event", () => {
    const html = renderToStaticMarkup(
      <CaptureStartScreen lang="de" profileId="p1" first />,
    );
    expect(html).toContain("Wie legst du dein erstes Event an?");
    expect(html).toContain("Am schnellsten");
    expect(html).toContain("Flyer oder Text hinzufügen");
    expect(html).toContain("Von Hand anlegen");
    expect(html).toContain("Später weitermachen");
    expect(html).toContain('role="group"');
    expect(hrefs(html)).toEqual(
      expect.arrayContaining([
        "/organizer/events/new/material?profile=p1",
        "/organizer/events/new/manual?profile=p1",
        "/organizer",
      ]),
    );
  });

  it("EVT-00a2: further events have their own wording and no progress bar", () => {
    const html = renderToStaticMarkup(
      <CaptureStartScreen lang="de" profileId="p1" first={false} />,
    );
    expect(html).toContain("Wie legst du dein Event an?");
    expect(html).not.toContain("erstes Event");
    expect(html).not.toContain('role="group"');
  });

  it("English: the same screen in the second language", () => {
    const html = renderToStaticMarkup(
      <CaptureStartScreen lang="en" profileId="p1" first />,
    );
    expect(html).toContain("How do you want to create your first event?");
    expect(html).not.toContain("Von Hand");
  });
});

describe("CaptureReadingScreen", () => {
  it("EVT-00d: says what is read, that nothing is published, and offers the way by hand", () => {
    const html = renderToStaticMarkup(
      <CaptureReadingScreen {...props()} slow={false} />,
    );
    expect(html).toContain("Wir lesen deinen Flyer");
    expect(html).toContain("Dein Flyer wird gelesen …");
    expect(html).toContain("Es wird nichts veröffentlicht.");
    expect(html).toContain(
      "Wenn du das Event von Hand anlegst, brechen wir das Auslesen ab.",
    );
    expect(html).toContain("Event von Hand anlegen");
    expect(html).not.toContain("Das dauert länger als gewöhnlich.");
  });

  it("EVT-00d2: slow replaces the info hint by the warning", () => {
    const html = renderToStaticMarkup(
      <CaptureReadingScreen {...props()} slow />,
    );
    expect(html).toContain("Das dauert länger als gewöhnlich.");
    expect(html).toContain("Dein Flyer wird noch gelesen …");
    expect(html).toContain("Dein Flyer geht nicht verloren.");
    expect(html).not.toContain("Es wird nichts veröffentlicht.");
  });

  it("names the sources: text only and both", () => {
    expect(
      renderToStaticMarkup(
        <CaptureReadingScreen
          {...props({ variant: "text", flyers: [], sourceText: "x" })}
          slow={false}
        />,
      ),
    ).toContain("Wir lesen deinen Text");
    expect(
      renderToStaticMarkup(
        <CaptureReadingScreen
          {...props({ variant: "both", sourceText: "x" })}
          slow
        />,
      ),
    ).toContain("Flyer und Text werden noch gelesen …");
  });

  it("further events: no progress bar", () => {
    expect(
      renderToStaticMarkup(
        <CaptureReadingScreen {...props({}, false)} slow={false} />,
      ),
    ).not.toContain('role="group"');
  });
});

describe("failed, nothing found, result", () => {
  it("EVT-00e: the material is kept, retry and manual", () => {
    const html = renderToStaticMarkup(
      <CaptureFailedScreen
        {...props({
          status: "failed",
          variant: "both",
          sourceText: "Fr 20.11., 12 €",
        })}
      />,
    );
    expect(html).toContain("Das hat nicht geklappt");
    expect(html).toContain(
      "Dein Flyer und dein Text sind gespeichert. Es ist nichts verloren.",
    );
    expect(html).toContain("Der Dienst ist gerade nicht erreichbar.");
    expect(html).toContain("flyer-zwischen-den-boxen.jpg");
    expect(html).toContain("Fr 20.11., 12 €");
    expect(html).toContain("Ansehen");
    expect(html).toContain("Noch einmal versuchen");
    expect(html).toContain("Event von Hand anlegen");
  });

  it("EVT-00f: other material instead of a retry", () => {
    const html = renderToStaticMarkup(
      <CaptureEmptyScreen {...props({ status: "empty" })} />,
    );
    expect(html).toContain("Wir haben nichts gefunden");
    expect(html).toContain(
      "In deinem Flyer konnten wir keine Eventangaben erkennen.",
    );
    expect(html).toContain("Anderen Flyer oder Text wählen");
    expect(html).not.toContain("Noch einmal versuchen");
  });

  it("the view link of a flyer opens in a new tab without a referrer", () => {
    const html = renderToStaticMarkup(
      <CaptureFailedScreen {...props({ status: "failed" })} />,
    );
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  const found = (over: Record<string, unknown> = {}) => ({
    version: 1 as const,
    inputs: { flyers: 1, text: false },
    fields: {
      title: {
        state: "provided" as const,
        value: "Zwischen den Boxen",
        source: "flyer" as const,
        check: false,
        evidence: null,
        alternatives: [],
      },
      format: { state: "unanswered" as const },
      start: { state: "unanswered" as const },
      end: { state: "unanswered" as const },
      place: { state: "unanswered" as const },
      price: { state: "unanswered" as const },
      access: { state: "unanswered" as const },
      ...over,
    },
  });

  it("EVT-00g: the result lists nine rows with pills, the flyer beside, nothing confirmed", () => {
    const html = renderToStaticMarkup(
      <CaptureResultScreen {...props({ status: "done", result: found() })} />,
    );
    expect(html).toContain("Flyer · Ergebnis");
    expect(html).toContain("Das haben wir gefunden");
    expect(html).toContain("Nichts davon ist bestätigt oder öffentlich.");
    expect(html).toContain("Zwischen den Boxen");
    expect(html).toContain("Vorschlag");
    expect(html).toContain("Nicht gefunden. Das Ende ist freiwillig.");
    expect(html).toContain("Dein Flyer");
    expect(html).toContain("Bild in neuem Tab öffnen");
    expect(html).toContain("Angaben prüfen");
    expect(html).toContain("Flyer oder Text ändern");
    expect(html).not.toContain("Flyer und Text passen bei");
    expect(hrefs(html)).toContain(
      "/organizer/events/new/suggestions?profile=p1",
    );
  });

  it("EVT-00h: a conflict between flyer and text gets the warning", () => {
    const html = renderToStaticMarkup(
      <CaptureResultScreen
        {...props({
          status: "done",
          variant: "both",
          sourceText: "Zwischen den Boxen, ab 23 Uhr",
          result: found({
            title: {
              state: "provided",
              value: "A",
              source: "flyer",
              check: false,
              evidence: null,
              alternatives: [{ value: "B", source: "text" }],
            },
          }),
        })}
      />,
    );
    expect(html).toContain("Flyer und Text · Ergebnis");
    expect(html).toContain(
      "Flyer und Text passen bei einer Angabe nicht zusammen.",
    );
    expect(html).toContain(
      "Wir zeigen beide. Du entscheidest im nächsten Schritt.",
    );
    expect(html).toContain("Dein Text");
    expect(html).toContain("Alles anzeigen");
  });

  it("a finished run without a usable result falls back to the way by hand", () => {
    const html = renderToStaticMarkup(
      <CaptureResultScreen {...props({ status: "done", result: null })} />,
    );
    expect(html).toContain("Event von Hand anlegen");
    expect(html).not.toContain("Das haben wir gefunden");
  });

  it("every form carries the run and the profile, never the text", () => {
    const html = renderToStaticMarkup(
      <CaptureFailedScreen
        {...props({ status: "failed", sourceText: "geheimer Text" })}
      />,
    );
    expect(html).toContain('name="runId"');
    expect(html).toContain('name="profileId"');
    // The text is shown to its owner but not part of any hidden field.
    expect(html).not.toMatch(/type="hidden"[^>]*geheimer/);
  });
});

describe("CaptureInputForm", () => {
  const html = renderToStaticMarkup(
    <CaptureInputForm lang="de" profileId="p1" manualHref="/m" />,
  );

  it("EVT-00b: empty input with the upload block, the text field and the notice", () => {
    expect(html).toContain("Flyer hinzufügen");
    expect(html).toContain(
      "Bis zu drei Bilder. JPG, PNG oder WebP, bis 5 MB je Bild",
    );
    expect(html).toContain("Keine Datei ausgewählt");
    expect(html).toContain("Text oder Zusatzinfos");
    expect(html).toContain("Flyer und Text nutzen wir nur zum Auslesen.");
    expect(html).toContain("höchstens 30 Tage");
    expect(html).toContain("Flyer oder Text auslesen");
    expect(html).toContain("Stattdessen von Hand eintragen");
    expect(hrefs(html)).toEqual(expect.arrayContaining(["/m", "/datenschutz"]));
  });

  it("accepts only the three image types and no counter at the start", () => {
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(html).not.toContain("Zeichen");
    expect(html).not.toContain("von 3 Bildern");
  });

  it("EVT-00b: the text size is 16 px (no zoom on a phone)", () => {
    expect(html).toMatch(/<textarea[^>]*text-base/);
  });
});
