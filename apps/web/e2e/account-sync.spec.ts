import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

// Env-gated smoke test: sign in, write a journal entry, confirm it syncs to
// a second signed-in device. Skips cleanly when no credentials are supplied
// (CI / local dev without a verified test account). See README.md
// "Accounts and sync" for how to create a verified test account.
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;

test.skip(!EMAIL || !PASSWORD, "set E2E_EMAIL/E2E_PASSWORD to run");

async function signIn(page: Page) {
  await page.goto("/account");
  await page.getByLabel("Email").fill(EMAIL!);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD!);
  await page.getByRole("button", { exact: true, name: "Sign in" }).click();
  await expect(page.getByText(/your journal is backed up/iu)).toBeVisible({
    timeout: 15_000,
  });
}

test("sign in, write an entry, sync round-trip", async ({ page }) => {
  await signIn(page);

  // Journal entries are written from the daily check-in, not the Journal
  // page itself (Journal only lists/exports/deletes).
  await page.goto("/checkin");
  const marker = `e2e-${Date.now()}`;
  // A fresh visit opens on the feelings step; the reflection box only
  // appears once the verse is showing.
  await page
    .getByRole("button", { name: "Just show me today’s verse" })
    .click();
  const journalBox = page.locator("#checkin-journal");
  await expect(journalBox).toBeVisible({ timeout: 15_000 });
  await journalBox.fill(marker);
  await page
    .getByRole("button", { exact: true, name: "Keep in journal" })
    .click();
  await expect(page.getByText(/kept in your journal/iu)).toBeVisible();

  // Force the push instead of racing the 3s debounce — deterministic rather
  // than a fixed sleep. "Sync now" also covers the pull side on this device.
  await page.goto("/account");
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText(/backed up/iu)).toBeVisible({ timeout: 15_000 });

  // Second context = second device: entry must arrive via sync.
  const ctx2 = await page.context().browser()!.newContext();
  const page2 = await ctx2.newPage();
  await signIn(page2);
  await page2.goto("/journal");
  await expect(page2.getByText(marker)).toBeVisible({ timeout: 20_000 });

  await ctx2.close();
});
