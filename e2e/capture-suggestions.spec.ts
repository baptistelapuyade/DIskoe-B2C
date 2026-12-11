import { expect, test, type Browser, type Page } from "@playwright/test";

import { clearMailbox, waitForCode } from "./support/inbucket";
import { makeFounder, provisionAs, sql, userIdByEmail } from "./support/seed";
import { germanContext } from "./support/language";
import { solidPng } from "./support/profile-flow";

// Needs the local Supabase stack (see the e2e-auth CI job). Covers wave 2,
// PR 2a/2b: a finished reading (text only, no flyer) is taken over step by
// step with "Passt so". Nothing is public or saved before the organizer
// confirms; the currency stays open until chosen; an open end gets no pill.
// The reading itself (Edge Function, model) is not run: its result is seeded
// the way the worker stores it.

const BASE_URL = "http://127.0.0.1:3000";
const SLOW = { timeout: 20_000 };

const run = `c${Date.now().toString(36)}`;

async function signInWithCode(page: Page, email: string) {
  await clearMailbox(email);
  await page.goto("/login");
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.getByRole("button", { name: "Code senden" }).click();

  const code = await waitForCode(email);
  await page.getByLabel("Code aus der E-Mail").fill(code);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await page.waitForURL("**/organizer");
}

// Screenshots, attached to the CI run (artifact "event-screens") so that they
// can be held against the Figma frames.
async function shot(page: Page, name: string) {
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `test-results/screens/${name}.png`,
    fullPage: true,
  });
}

const eventOf = (profile: string) =>
  sql(`select id from public.events where organizer_id = '${profile}'`);

const provided = (
  value: unknown,
  check = false,
  evidence: string | null = null,
) => ({
  state: "provided",
  value,
  source: "text",
  check,
  evidence,
  alternatives: [],
});

// An organizer with a profile (provisioned the way the founder does it) and a
// finished reading for it. `tag` keeps the accounts of the tests apart.
async function organizerWithReading(
  browser: Browser,
  tag: string,
  flyers: Buffer[] = [],
) {
  const founderEmail = `cs-founder-${tag}-${run}@example.test`;
  const ownerEmail = `cs-owner-${tag}-${run}@example.test`;

  const context = await germanContext(browser, {
    baseURL: BASE_URL,
    viewport: { width: 1128, height: 900 },
  });
  const page = await context.newPage();

  await signInWithCode(page, ownerEmail);
  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.waitForURL("**/signed-out", SLOW);
  await signInWithCode(page, founderEmail);
  const founderId = userIdByEmail(founderEmail);
  makeFounder(founderId);
  const ownerId = userIdByEmail(ownerEmail);
  const profile = provisionAs(
    founderId,
    ownerId,
    `cs-${tag}-${run}`,
    "Club Test",
  );
  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.waitForURL("**/signed-out", SLOW);
  await signInWithCode(page, ownerEmail);

  // The finished reading as the worker stores it: price 12 without a currency
  // ("Bitte prüfen"), an open end, a place, access at the door.
  const result = {
    version: 1,
    inputs: { flyers: flyers.length, text: true },
    fields: {
      title: provided("Zwischen den Boxen"),
      format: provided("club_night"),
      start: provided({ date: "2026-11-20", time: "22:00" }),
      end: { state: "unknown", source: "text", check: false },
      place: provided({
        name: "Club Nebenraum",
        addressLine: "Hinterhof 4",
        postalCode: "10115",
        city: "Berlin",
      }),
      price: provided(
        {
          model: "fixed",
          amountMinor: 1200,
          maxAmountMinor: null,
          currency: null,
        },
        true,
        "12",
      ),
      access: provided({
        kinds: ["door"],
        onlineTicketUrl: null,
        onlineRegistrationUrl: null,
      }),
    },
  };
  // Flyers are uploaded the way the organizer does it (the original lands in the
  // private storage); the reading is then seeded with them.
  if (flyers.length > 0) {
    await page.goto(`/organizer/events/new/material?profile=${profile}`);

    for (const [index, buffer] of flyers.entries()) {
      await page.locator('input[type="file"]').setInputFiles({
        name: `flyer-${index + 1}.png`,
        mimeType: "image/png",
        buffer,
      });
      await expect(
        page.getByText(`flyer-${index + 1}.png`).first(),
      ).toBeVisible(SLOW);
    }
  }

  const runId = sql(
    `insert into public.capture_runs (owner_id, profile_id, status, source_text, result, finished_at)
     values ('${ownerId}', '${profile}', 'done', 'Zwischen den Boxen, Fr 20.11. um 22 Uhr, Eintritt 12', '${JSON.stringify(result)}'::jsonb, now())
     returning id`,
  )
    .split("\n")[0]
    .trim();

  for (const index of flyers.keys()) {
    sql(
      `insert into public.capture_run_flyers (run_id, position, asset_id)
       select '${runId}', ${index + 1}, id from public.media_assets
        where uploader_id = '${ownerId}' and original_filename = 'flyer-${index + 1}.png'`,
    );
  }

  return { page, profile, runId, ownerId };
}

test("a reading is taken over step by step with Passt so", async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const { page, profile, runId } = await organizerWithReading(browser, "a");

  // 1. The result list. Nothing exists yet: no draft before "Passt so".
  await page.goto(`/organizer/events/new?profile=${profile}`);
  await expect(
    page.getByRole("heading", { name: "Das haben wir gefunden", level: 1 }),
  ).toBeVisible(SLOW);
  expect(
    sql(`select count(*) from public.events where organizer_id = '${profile}'`),
  ).toBe("0");
  await page.getByRole("link", { name: "Angaben prüfen" }).click();

  // 2. Step 1 with the suggestion; "Passt so" creates the draft and links the run.
  await expect(page.getByLabel("Titel")).toHaveValue(
    "Zwischen den Boxen",
    SLOW,
  );
  await expect(
    page.getByText("Vorschlag aus deinem Text").first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Passt so, weiter zu Datum und Uhrzeit" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Wann findet es statt?", level: 1 }),
  ).toBeVisible(SLOW);
  const eventId = sql(
    `select id from public.events where organizer_id = '${profile}'`,
  );
  expect(
    sql(`select event_id from public.capture_runs where id = '${runId}'`),
  ).toBe(eventId);

  // 3. Step 2: the start is a suggestion with a pill; the open end has none
  // (nothing is suggested), only the note that names the source.
  await expect(page.getByText("Vorschlag aus deinem Text")).toHaveCount(1);
  await expect(
    page.getByText(
      "Im Text steht, dass das Ende offen ist. Wir haben kein Ende eingetragen.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Passt so, weiter zum Ort" }).click();
  await expect(
    page.getByRole("heading", { name: "Wo findet es statt?", level: 1 }),
  ).toBeVisible(SLOW);
  // 22:00 Berlin time in November is 21:00 UTC; the end stays open.
  const time = sql(
    `select to_char(r.start_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI'), coalesce(r.end_at::text, 'none'), r.end_state
       from public.events e join public.event_revisions r on r.id = e.draft_revision_id
      where e.id = '${eventId}'`,
  );
  expect(time).toBe("2026-11-20T21:00|none|unknown");

  // 4. Step 4: the amount comes as a suggestion, the currency stays open.
  await page.goto(`/organizer/events/${eventId}/edit/price`);
  await expect(
    page.getByRole("heading", { name: "Preis und Zugang", level: 1 }),
  ).toBeVisible(SLOW);
  await expect(page.getByLabel("Betrag")).toHaveValue("12,00", SLOW);
  await expect(
    page.getByText("Im Text steht „12“, aber keine Währung. Wähle sie aus."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Passt so, weiter zum Eventbild" })
    .click();
  await expect(page.getByText("Wähle eine Währung aus.").first()).toBeVisible(
    SLOW,
  );
  // Nothing was saved with a made-up currency: the price is still empty.
  expect(
    sql(
      `select coalesce(r.price_amount_minor::text, 'none') from public.events e join public.event_revisions r on r.id = e.draft_revision_id where e.id = '${eventId}'`,
    ),
  ).toBe("none");

  await page.getByRole("combobox", { name: "Währung" }).click();
  await page.getByRole("option", { name: /Euro/ }).first().click();
  await page
    .getByRole("button", { name: "Passt so, weiter zum Eventbild" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Zeig dein Event", level: 1 }),
  ).toBeVisible(SLOW);
  expect(
    sql(
      `select r.price_model || '|' || r.price_amount_minor || '|' || r.currency from public.events e join public.event_revisions r on r.id = e.draft_revision_id where e.id = '${eventId}'`,
    ),
  ).toBe("fixed|1200|EUR");

  // The draft stays private: nothing is approved or published.
  expect(
    sql(
      `select published_revision_id is null and first_approved_revision_id is null from public.events where id = '${eventId}'`,
    ),
  ).toBe("t");
});

test("Später weitermachen saves only what the organizer changed", async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const { page, profile } = await organizerWithReading(browser, "b");
  const draft = (columns: string) =>
    sql(
      `select ${columns} from public.events e join public.event_revisions r on r.id = e.draft_revision_id where e.organizer_id = '${profile}'`,
    );

  await page.goto(`/organizer/events/new?profile=${profile}`);
  await page.getByRole("link", { name: "Angaben prüfen" }).click();
  await page
    .getByRole("button", { name: "Passt so, weiter zu Datum und Uhrzeit" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Wann findet es statt?", level: 1 }),
  ).toBeVisible(SLOW);

  // Leaving with "Später" and no change: the unconfirmed suggestion (start,
  // open end) is not saved.
  await expect(page.getByText("Vorschlag aus deinem Text")).toHaveCount(1);
  await page.getByRole("button", { name: "Später weitermachen" }).click();
  await page.waitForURL("**/saved", SLOW);
  expect(
    draft(
      "r.start_state || '|' || coalesce(r.start_at::text, 'none') || '|' || r.end_state",
    ),
  ).toBe("unanswered|none|unanswered");

  // The suggestion is still there when the organizer comes back. Changing the
  // start time saves the start; the untouched end stays unanswered.
  await page.goto(`/organizer/events/${eventOf(profile)}/edit/time`);
  await expect(page.getByText("Vorschlag aus deinem Text")).toHaveCount(
    1,
    SLOW,
  );
  await page.getByLabel("Uhrzeit").first().fill("23:00");
  await page.getByRole("button", { name: "Später weitermachen" }).click();
  await page.waitForURL("**/saved", SLOW);
  expect(
    draft(
      "to_char(r.start_at at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI') || '|' || r.end_state",
    ),
  ).toBe("2026-11-20T22:00|unanswered");
});

test("the place is one group: shown as a suggestion, saved only when checked", async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const { page, profile } = await organizerWithReading(browser, "d");
  const place = () =>
    sql(
      `select r.place_state || '|' || coalesce(r.place_name, '-') || '|' || coalesce(r.address_line, '-') || '|' || coalesce(r.postal_code, '-') || '|' || coalesce(r.city, '-')
         from public.events e join public.event_revisions r on r.id = e.draft_revision_id
        where e.organizer_id = '${profile}'`,
    );

  await page.goto(`/organizer/events/new?profile=${profile}`);
  await page.getByRole("link", { name: "Angaben prüfen" }).click();
  await page
    .getByRole("button", { name: "Passt so, weiter zu Datum und Uhrzeit" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Wann findet es statt?", level: 1 }),
  ).toBeVisible(SLOW);
  const eventId = eventOf(profile);

  // The place step shows the four parts of the reading with one pill, the
  // notice and the source column; nothing is saved yet.
  await page.goto(`/organizer/events/${eventId}/edit/place`);
  await expect(
    page.getByRole("heading", { name: "Wo findet es statt?", level: 1 }),
  ).toBeVisible(SLOW);
  await expect(page.getByLabel("Name des Ortes")).toHaveValue("Club Nebenraum");
  await expect(page.getByLabel("Straße und Hausnummer")).toHaveValue(
    "Hinterhof 4",
  );
  await expect(page.getByLabel("Postleitzahl")).toHaveValue("10115");
  await expect(page.getByLabel("Stadt")).toHaveValue("Berlin");
  await expect(page.getByText("Vorschlag aus deinem Text")).toHaveCount(1);
  await expect(page.getByText("Diese Angaben sind Vorschläge.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Passt so, weiter zu Preis und Zugang" }),
  ).toBeVisible();
  expect(place()).toBe("unanswered|-|-|-|-");
  await shot(page, "step-3-place-suggestion");

  // "Später" without a change keeps the suggestion out of the draft.
  await page.getByRole("button", { name: "Später weitermachen" }).click();
  await page.waitForURL("**/saved", SLOW);
  expect(place()).toBe("unanswered|-|-|-|-");

  // Changing one part makes the group the organizer's: the pill and the notice
  // go, the button is the plain "Weiter", and all four parts are saved.
  await page.goto(`/organizer/events/${eventId}/edit/place`);
  await expect(page.getByText("Vorschlag aus deinem Text")).toHaveCount(
    1,
    SLOW,
  );
  await page.getByLabel("Stadt").fill("Potsdam");
  await expect(page.getByText("Vorschlag aus deinem Text")).toHaveCount(0);
  await expect(page.getByText("Diese Angaben sind Vorschläge.")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Weiter zu Preis und Zugang" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Preis und Zugang", level: 1 }),
  ).toBeVisible(SLOW);
  expect(place()).toBe("provided|Club Nebenraum|Hinterhof 4|10115|Potsdam");
});

test("a flyer becomes the event image as an own copy", async ({ browser }) => {
  test.setTimeout(300_000);

  // Flyer 1 is too small for an event image (400 × 400 at least), flyer 2 is fine.
  const { page, profile, runId } = await organizerWithReading(browser, "c", [
    solidPng(200, 200),
    solidPng(600, 600),
  ]);

  await page.goto(`/organizer/events/new?profile=${profile}`);
  await page.getByRole("link", { name: "Angaben prüfen" }).click();
  await page
    .getByRole("button", { name: "Passt so, weiter zu Datum und Uhrzeit" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Wann findet es statt?", level: 1 }),
  ).toBeVisible(SLOW);
  const eventId = eventOf(profile);

  await page.goto(`/organizer/events/${eventId}/edit/image`);
  await expect(
    page.getByRole("heading", { name: "Zeig dein Event", level: 1 }),
  ).toBeVisible(SLOW);
  await expect(page.getByText("Aus deinem Flyer")).toBeVisible();
  await expect(
    page.getByText("Oder ein anderes Bild hinzufügen"),
  ).toBeVisible();
  const use = page.getByRole("button", { name: "Als Eventbild verwenden" });
  await expect(use).toHaveCount(2);
  // Screenshots to hold against the Figma frames (EVT-05g, desktop and mobile).
  await shot(page, "05g-eventbild-flyer");
  await page.setViewportSize({ width: 390, height: 900 });
  await shot(page, "05g-eventbild-flyer-mobil");
  await page.setViewportSize({ width: 1128, height: 900 });

  // Too small: the same notice as for an upload, nothing is set.
  await use.first().click();
  // ... and the notice stands at the card of that flyer (UX-28), not on top.
  const firstCard = page.locator("section > div", { hasText: "flyer-1.png" });
  await expect(firstCard.getByText("Das Bild ist zu klein.")).toBeVisible(SLOW);
  expect(
    sql(
      `select r.event_image_use_id is null from public.events e join public.event_revisions r on r.id = e.draft_revision_id where e.id = '${eventId}'`,
    ),
  ).toBe("t");

  // The second flyer becomes the picture; the cards go away.
  // While the flyer is taken over the button shows the loading state and the
  // other actions are locked (UX-27); the server action is held back here.
  await page.route("**/edit/image", async (route) => {
    if (route.request().method() === "POST") {
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }

    await route.continue();
  });
  await use.last().click();
  await expect(
    page.getByRole("button", { name: "Übernimmt …" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Weiter zur Atmosphäre" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Später weitermachen" }),
  ).toBeDisabled();
  await expect(page.getByText("Aus deinem Flyer")).toHaveCount(0, SLOW);
  await expect(page.getByText("flyer-2.png")).toBeVisible();
  const picture = page.locator("main img").first();
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

  // An own copy: another file and another row than the flyer original.
  const copy = sql(
    `select a.id || '|' || a.private_object_path from public.events e
       join public.event_revisions r on r.id = e.draft_revision_id
       join public.media_uses u on u.id = r.event_image_use_id
       join public.media_assets a on a.id = u.asset_id
      where e.id = '${eventId}'`,
  );
  const [copyId, copyPath] = copy.split("|");
  expect(
    sql(
      `select count(*) from public.capture_run_flyers where run_id = '${runId}' and asset_id = '${copyId}'`,
    ),
  ).toBe("0");

  // The reading is purged (here: 31 days after the last change); the flyer
  // originals go, the event image stays.
  sql(
    `set session_replication_role = replica; update public.capture_runs set updated_at = now() - interval '31 days' where id = '${runId}'`,
  );
  const purged = sql(
    `select array_to_string(public.purge_capture_runs(), ',')`,
  );
  expect(purged.split(",")).toHaveLength(2);
  expect(purged).not.toContain(copyPath);
  expect(
    sql(`select count(*) from public.media_assets where id = '${copyId}'`),
  ).toBe("1");
  expect(
    sql(
      `select count(*) from public.media_assets a join public.media_uses u on u.asset_id = a.id where u.event_id = '${eventId}' and u.role = 'event_image'`,
    ),
  ).toBe("1");
});

test("a slow retry shows the hint once under the whole row of actions", async ({
  browser,
}) => {
  test.setTimeout(120_000);

  const { page, profile, runId } = await organizerWithReading(browser, "w");
  // The reading failed: the screen offers "Noch einmal versuchen" next to
  // "Event von Hand anlegen" (a row of two buttons, each in its own form).
  sql(
    `update public.capture_runs set status = 'failed', error_code = 'provider_unavailable', result = null where id = '${runId}'`,
  );

  await page.goto(`/organizer/events/new?profile=${profile}`);
  const retry = page.getByRole("button", { name: "Noch einmal versuchen" });
  const manual = page.getByRole("button", { name: "Event von Hand anlegen" });
  await expect(retry).toBeVisible(SLOW);
  const before = await manual.boundingBox();

  // UX-27: the loading state at once, after about ten seconds one hint.
  await page.route("**/organizer/events/new**", async (route) => {
    if (route.request().method() === "POST")
      await new Promise((resolve) => setTimeout(resolve, 12_000));
    await route.continue();
  });
  const longWait = page.getByText(
    "Das dauert länger als gewöhnlich. Bleib kurz auf dieser Seite.",
  );
  await retry.click();
  await expect(
    page.getByRole("button", { name: "Versucht es …" }),
  ).toBeDisabled();
  await expect(longWait).toHaveCount(0);
  await expect(longWait).toBeVisible({ timeout: 11_000 });
  await expect(longWait).toHaveCount(1);

  // The hint stands under the row: the button beside the loading one stays on
  // the same line (its x changes only because the loading text is shorter).
  const after = await manual.boundingBox();
  expect(after?.y).toBe(before?.y);
});
