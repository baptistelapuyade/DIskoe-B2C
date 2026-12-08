import { expect, test, type Browser, type Page } from "@playwright/test";

import { clearMailbox, waitForCode } from "./support/inbucket";
import { makeFounder, provisionAs, sql, userIdByEmail } from "./support/seed";
import { germanContext } from "./support/language";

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
async function organizerWithReading(browser: Browser, tag: string) {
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
  // ("Bitte prüfen"), an open end, access at the door.
  const result = {
    version: 1,
    inputs: { flyers: 0, text: true },
    fields: {
      title: provided("Zwischen den Boxen"),
      format: provided("club_night"),
      start: provided({ date: "2026-11-20", time: "22:00" }),
      end: { state: "unknown", source: "text", check: false },
      place: { state: "unanswered" },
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
  const runId = sql(
    `insert into public.capture_runs (owner_id, profile_id, status, source_text, result, finished_at)
     values ('${ownerId}', '${profile}', 'done', 'Zwischen den Boxen, Fr 20.11. um 22 Uhr, Eintritt 12', '${JSON.stringify(result)}'::jsonb, now())
     returning id`,
  )
    .split("\n")[0]
    .trim();

  return { page, profile, runId };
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
