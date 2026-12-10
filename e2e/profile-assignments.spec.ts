import { expect, test, type Page } from "@playwright/test";

import { clearMailbox, waitForCode } from "./support/inbucket";
import { germanContext } from "./support/language";
import { makeFounder, provisionAs, sql, userIdByEmail } from "./support/seed";

// Needs the local Supabase stack (see the e2e-auth CI job). Covers the
// assignment of prepared profiles: the founder assigns a profile to an address
// (FDB-07b/c), the person signs in with exactly that address and finds the
// profile; a different address finds nothing.

const BASE_URL = "http://127.0.0.1:3000";
const SLOW = { timeout: 20_000 };

const run = `z${Date.now().toString(36)}`;
const emails = {
  founder: `founder-${run}@example.test`,
  // Signs in once before the assignment (an account without a profile).
  early: `early-${run}@example.test`,
  // Has no account when the profile is assigned.
  late: `late-${run}@example.test`,
  stranger: `stranger-${run}@example.test`,
};
const names = {
  early: `Freie Areale ${run}`,
  late: `Atelier Nord ${run}`,
  kept: `Noch frei ${run}`,
};

async function signIn(page: Page, email: string, to: string) {
  await clearMailbox(email);
  await page.goto("/login");
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.getByRole("button", { name: "Code senden" }).click();
  const code = await waitForCode(email);
  await page.getByLabel("Code aus der E-Mail").fill(code);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await page.waitForURL(`**${to}`, SLOW);
}

function owner(name: string): string {
  return sql(
    `select u.email from public.profiles p join auth.users u on u.id = p.owner_id join public.profile_revisions r on r.id = p.draft_revision_id where r.name = '${name}'`,
  );
}

test.describe.configure({ mode: "serial" });

test.describe("prepared profiles", () => {
  test.setTimeout(180_000);

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(300_000);

    // Accounts that exist before the assignment: the founder and one organizer.
    for (const email of [emails.founder, emails.early]) {
      const context = await germanContext(browser, { baseURL: BASE_URL });
      await signIn(await context.newPage(), email, "/organizer");
      await context.close();
    }

    const founderId = userIdByEmail(emails.founder);
    makeFounder(founderId);
    // The founder prepares three profiles in his own account.
    provisionAs(founderId, founderId, `early-${run}`, names.early);
    provisionAs(founderId, founderId, `late-${run}`, names.late);
    provisionAs(founderId, founderId, `kept-${run}`, names.kept);
  });

  test("the founder assigns profiles to addresses", async ({ browser }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    await signIn(page, emails.founder, "/organizer");

    await page.goto("/internal/assignments");
    await expect(
      page.getByRole("heading", { name: "Anmeldungen", level: 1 }),
    ).toBeVisible(SLOW);

    await page
      .getByRole("link", { name: "Profil einem Login zuordnen" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Profil einem Login zuordnen" }),
    ).toBeVisible(SLOW);

    // Nothing chosen and a broken address: both are named, the input stays.
    await page.getByRole("button", { name: "Zuordnen", exact: true }).click();
    await expect(page.getByText("Wähle ein Profil.")).toBeVisible(SLOW);
    await page
      .getByLabel("Profil", { exact: true })
      .selectOption({ label: names.early });
    await page
      .getByLabel("E-Mail-Adresse des Organizers")
      .fill("nicht-vollstaendig");
    await page.getByRole("button", { name: "Zuordnen", exact: true }).click();
    await expect(
      page.getByText("Das ist keine vollständige E-Mail-Adresse. Prüfe sie."),
    ).toBeVisible(SLOW);
    await expect(page.getByLabel("E-Mail-Adresse des Organizers")).toHaveValue(
      "nicht-vollstaendig",
    );
    await expect(page.getByLabel("Profil", { exact: true })).toHaveValue(
      (await page
        .getByRole("option", { name: names.early })
        .getAttribute("value")) ?? "",
    );

    // The address is normalized; the result shows it shortened.
    await page
      .getByLabel("E-Mail-Adresse des Organizers")
      .fill(` ${emails.early.toUpperCase()} `);
    await page.getByRole("button", { name: "Zuordnen", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Zugeordnet" })).toBeVisible(
      SLOW,
    );
    await expect(
      page.getByText(`${names.early} ist ea***@example.test zugeordnet.`),
    ).toBeVisible();
    await expect(page.getByText(/Es ging keine Mail raus/)).toBeVisible();
    // The full address is neither on the page nor in the URL.
    await expect(page.getByText(emails.early)).toHaveCount(0);
    expect(page.url()).not.toContain("example.test");

    await page.getByRole("link", { name: "Zur Anmeldeliste" }).click();
    await expect(page.getByRole("cell", { name: names.early })).toBeVisible(
      SLOW,
    );

    // The second profile goes to an address that has no account yet.
    await page.goto("/internal/assignments/new");
    await page
      .getByLabel("Profil", { exact: true })
      .selectOption({ label: names.late });
    await page.getByLabel("E-Mail-Adresse des Organizers").fill(emails.late);
    await page.getByRole("button", { name: "Zuordnen", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Zugeordnet" })).toBeVisible(
      SLOW,
    );

    await page.goto("/internal/assignments");
    const early = page.getByRole("row", { name: new RegExp(names.early) });
    await expect(early).toContainText("ea***@example.test");
    await expect(early).toContainText("Noch nicht angemeldet");
    await expect(
      page.getByRole("row", { name: new RegExp(names.late) }),
    ).toContainText("Noch nicht angemeldet");

    // Assigned profiles leave the choice; the third stays.
    await page.goto("/internal/assignments/new");
    const options = await page
      .getByLabel("Profil", { exact: true })
      .locator("option")
      .allTextContents();
    expect(options).toContain(names.kept);
    expect(options).not.toContain(names.early);
    expect(options).not.toContain(names.late);

    await context.close();
  });

  test("a person who is not the founder cannot reach the pages", async ({
    browser,
  }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    await signIn(page, emails.stranger, "/organizer");

    const response = await page.goto("/internal/assignments/new");
    expect(response?.status()).toBe(404);
    await context.close();
  });

  test("nobody has the profile before signing in", async () => {
    expect(owner(names.early)).toBe(emails.founder);
    expect(owner(names.late)).toBe(emails.founder);
    expect(owner(names.kept)).toBe(emails.founder);
  });

  test("a different address finds no profile", async ({ browser }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    await signIn(page, emails.stranger, "/organizer");
    await expect(page.getByText(names.early)).toHaveCount(0);
    await expect(page.getByText(names.late)).toHaveCount(0);
    await context.close();

    expect(owner(names.early)).toBe(emails.founder);
  });

  test("the assigned address takes the profile over at the next sign-in", async ({
    browser,
  }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    await signIn(page, emails.early, "/organizer");
    await expect(page.getByText(names.early)).toBeVisible(SLOW);
    await expect(page.getByText(names.late)).toHaveCount(0);
    await context.close();

    expect(owner(names.early)).toBe(emails.early);
    expect(owner(names.late)).toBe(emails.founder);
  });

  test("an address without an account takes the profile over at its first sign-in", async ({
    browser,
  }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    await signIn(page, emails.late, "/organizer");
    await expect(page.getByText(names.late)).toBeVisible(SLOW);
    await context.close();

    expect(owner(names.late)).toBe(emails.late);
  });

  test("the list shows who has signed in", async ({ browser }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    await signIn(page, emails.founder, "/organizer");
    await page.goto("/internal/assignments");

    for (const name of [names.early, names.late]) {
      await expect(
        page.getByRole("row", { name: new RegExp(name) }),
      ).toContainText("Angemeldet");
      await expect(
        page.getByRole("row", { name: new RegExp(name) }),
      ).not.toContainText("Noch nicht");
    }

    // The takeover is final: the profile left the founder's choice.
    await page.goto("/internal/assignments/new");
    const options = await page
      .getByLabel("Profil", { exact: true })
      .locator("option")
      .allTextContents();
    expect(options).toContain(names.kept);
    expect(options).not.toContain(names.early);
    await context.close();
  });
});
