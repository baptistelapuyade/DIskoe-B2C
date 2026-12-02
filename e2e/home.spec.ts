import { expect, test } from "@playwright/test";

import { germanContext } from "./support/language";

test("start page loads", async ({ browser }) => {
  const context = await germanContext(browser);
  const page = await context.newPage();

  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Das technische Grundgerüst steht." }),
  ).toBeVisible();
  await context.close();
});
