import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { clearMailbox, waitForCode } from "./support/inbucket";
import { germanContext } from "./support/language";
import { makeFounder, provisionAs, sql, userIdByEmail } from "./support/seed";

// Needs the local Supabase stack (see the e2e-auth CI job). Covers the
// invitation (ORG-101) and the take-over screen (ORG-102) of prepared
// profiles: the founder copies the link (FDB-07c), the organizer opens
// /invite#<token>, signs in with the assigned address and accepts the profile.

const BASE_URL = "http://127.0.0.1:3000";
const SLOW = { timeout: 20_000 };
const TOKEN = /^http:\/\/127\.0\.0\.1:3000\/invite#([0-9a-f]{64})$/;

const run = `i${Date.now().toString(36)}`;
const emails = {
  founder: `founder-${run}@example.test`,
  invitee: `invitee-${run}@example.test`,
  renewed: `renewed-${run}@example.test`,
  // Signed in before the assignment and stays signed in.
  online: `online-${run}@example.test`,
  stranger: `stranger-${run}@example.test`,
};
const names = {
  invitee: `Nebenraum ${run}`,
  renewed: `Werkstatt ${run}`,
  online: `Hinterhof ${run}`,
};
const links: Record<string, string> = {};
const tokenOf = (url: string) => TOKEN.exec(url)?.[1] ?? "";

async function enterCode(page: Page, email: string, to: string) {
  await clearMailbox(email);
  await page.getByLabel("E-Mail-Adresse").fill(email);
  await page.getByRole("button", { name: "Code senden" }).click();
  const code = await waitForCode(email);
  await page.getByLabel("Code aus der E-Mail").fill(code);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await page.waitForURL(`**${to}`, SLOW);
}

async function signIn(page: Page, email: string, to: string) {
  await page.goto("/login");
  await enterCode(page, email, to);
}

async function assign(page: Page, profileName: string, email: string) {
  await page.goto("/internal/assignments/new");
  // A profile that waits for its first sign-in carries a suffix in the list.
  const value = await page
    .getByRole("option", { name: new RegExp(profileName) })
    .getAttribute("value");
  await page.getByLabel("Profil", { exact: true }).selectOption(value ?? "");
  await page.getByLabel("E-Mail-Adresse des Organizers").fill(email);
  await page.getByRole("button", { name: "Zuordnen", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Zugeordnet" })).toBeVisible(
    SLOW,
  );
  return page.getByLabel("Einladungslink").inputValue();
}

function status(name: string): string {
  return sql(
    `select a.status from public.profile_assignments a join public.profiles p on p.id = a.profile_id join public.profile_revisions r on r.id = p.draft_revision_id where r.name = '${name}'`,
  );
}

test.describe.configure({ mode: "serial" });

test.describe("invitation and take-over", () => {
  test.setTimeout(180_000);
  let online: BrowserContext;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(300_000);

    for (const email of [emails.founder, emails.stranger]) {
      const context = await germanContext(browser, { baseURL: BASE_URL });
      await signIn(await context.newPage(), email, "/organizer");
      await context.close();
    }

    // This organizer signs in first (an account without a profile) and keeps
    // the session while the founder assigns a profile to the address.
    online = await germanContext(browser, { baseURL: BASE_URL });
    await signIn(await online.newPage(), emails.online, "/organizer");

    const founderId = userIdByEmail(emails.founder);
    makeFounder(founderId);
    provisionAs(founderId, founderId, `inv-${run}`, names.invitee);
    provisionAs(founderId, founderId, `ren-${run}`, names.renewed);
    provisionAs(founderId, founderId, `onl-${run}`, names.online);
  });

  test.afterAll(async () => {
    await online?.close();
  });

  test("the founder gets an invitation link once and can issue a new one", async ({
    browser,
  }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    await signIn(page, emails.founder, "/organizer");

    links.invitee = await assign(page, names.invitee, emails.invitee);
    expect(links.invitee).toMatch(TOKEN);
    await expect(page.getByText(/Es ging keine Mail raus/)).toBeVisible();
    await expect(page.getByText(/nur jetzt/)).toBeVisible();
    // The link is on the page, never in the address bar or the shortened line.
    expect(page.url()).not.toContain("invite");
    await page.getByRole("button", { name: "Link kopieren" }).click();

    links.renewedOld = await assign(page, names.renewed, emails.renewed);
    // A profile that waits for its first sign-in is offered again.
    await page.goto("/internal/assignments/new");
    await expect(
      page.getByRole("option", {
        name: `${names.renewed} · wartet auf Anmeldung (neuer Link)`,
      }),
    ).toBeAttached();
    links.renewed = await assign(page, names.renewed, emails.renewed);
    expect(tokenOf(links.renewed)).not.toBe(tokenOf(links.renewedOld));

    links.online = await assign(page, names.online, emails.online);
    await context.close();
  });

  test("an invalid or replaced link is the normal sign-in without an error", async ({
    browser,
  }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();

    for (const url of [
      `/invite#${"0".repeat(64)}`,
      "/invite",
      "/invite#kein-token",
      `/invite#${tokenOf(links.renewedOld)}`,
    ]) {
      await page.goto(url);
      await expect(
        page.getByRole("heading", { name: "Dein Kulturauftritt beginnt hier" }),
      ).toBeVisible(SLOW);
      // (Next.js keeps an empty route announcer with role "alert".)
      await expect(
        page.locator('[role="alert"]:not(#__next-route-announcer__)'),
      ).toHaveCount(0);
      await expect(page.getByText(names.renewed)).toHaveCount(0);
    }

    // The new link shows the name.
    await page.goto(`/invite#${tokenOf(links.renewed)}`);
    await expect(
      page.getByRole("heading", {
        name: `Dein Profil „${names.renewed}“ wartet auf dich`,
      }),
    ).toBeVisible(SLOW);
    await context.close();
  });

  test("the organizer opens the link, signs in and accepts the profile", async ({
    browser,
  }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    // The token must never be part of a request to the application.
    const token = tokenOf(links.invitee);
    const leaks: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith(BASE_URL)) return;
      if (request.url().includes(token) || request.postData()?.includes(token))
        leaks.push(request.url());
    });

    await page.goto(links.invitee);
    await expect(
      page.getByRole("heading", {
        name: `Dein Profil „${names.invitee}“ wartet auf dich`,
      }),
    ).toBeVisible(SLOW);
    await expect(page.getByText("Einladung", { exact: true })).toBeVisible();
    // The address is not known from the link: the field starts empty.
    await expect(page.getByLabel("E-Mail-Adresse")).toHaveValue("");

    // The language switch keeps the page (and the name) in place.
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: `Your profile “${names.invitee}” is waiting for you`,
      }),
    ).toBeVisible(SLOW);
    await page.getByRole("button", { name: "DE", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: `Dein Profil „${names.invitee}“ wartet auf dich`,
      }),
    ).toBeVisible(SLOW);

    await enterCode(page, emails.invitee, "/organizer");

    // ORG-102: the prepared profile comes first, as a suggestion.
    await expect(
      page.getByRole("heading", { name: "Das haben wir für dich vorbereitet" }),
    ).toBeVisible(SLOW);
    await expect(page.getByText(names.invitee, { exact: true })).toBeVisible();
    await expect(page.getByText("Vorschlag von DISKOE")).toBeVisible();
    await expect(
      page.getByText("Öffentlich zugängliche Flyer und Profile"),
    ).toBeVisible();
    const notMine = page.getByRole("link", {
      name: "Das ist nicht mein Projekt",
    });
    await expect(notMine).toHaveAttribute(
      "href",
      new RegExp(`^mailto:hello@diskoe\\.world\\?subject=.*${run}`),
    );
    expect(status(names.invitee)).toBe("claimed");

    // UX-27: a slow answer shows the loading state at once and, after about
    // ten seconds, the hint under the button (Z38.longwait.line).
    await page.route("**/organizer", async (route) => {
      if (route.request().method() === "POST")
        await new Promise((resolve) => setTimeout(resolve, 12_000));
      await route.continue();
    });
    const accept = page.getByRole("button", {
      name: "Profil prüfen und ergänzen",
    });
    const longWait = page.getByText(
      "Das dauert länger als gewöhnlich. Bleib kurz auf dieser Seite.",
    );
    await accept.click();
    await expect(page.getByRole("button", { name: "Öffnet …" })).toBeDisabled();
    await expect(longWait).toHaveCount(0);
    await expect(longWait).toBeVisible({ timeout: 11_000 });
    await page.waitForURL("**/organizer/profiles/*/edit", SLOW);
    expect(status(names.invitee)).toBe("accepted");

    // Accepted: the normal start page, no prepared screen any more.
    await page.goto("/organizer");
    await expect(
      page.getByRole("heading", { name: "Dein Profil", level: 1 }),
    ).toBeVisible(SLOW);
    await expect(
      page.getByRole("heading", { name: "Das haben wir für dich vorbereitet" }),
    ).toHaveCount(0);

    expect(leaks).toEqual([]);
    await context.close();
  });

  test("a signed-in organizer who opens the link gets the profile at once", async () => {
    const page = await online.newPage();
    await page.goto(links.online);
    await expect(
      page.getByRole("heading", { name: "Das haben wir für dich vorbereitet" }),
    ).toBeVisible(SLOW);
    await expect(page.getByText(names.online, { exact: true })).toBeVisible();
    await page.close();
  });

  test("another address does not get the profile through the link", async ({
    browser,
  }) => {
    const context = await germanContext(browser, { baseURL: BASE_URL });
    const page = await context.newPage();
    await page.goto(links.renewed);
    await enterCode(page, emails.stranger, "/organizer");
    await expect(
      page.getByRole("heading", { name: "Dein Konto hat noch kein Profil" }),
    ).toBeVisible(SLOW);
    await expect(page.getByText(names.renewed)).toHaveCount(0);
    expect(status(names.renewed)).toBe("pending");
    await context.close();
  });
});
