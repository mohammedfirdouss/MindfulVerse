import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { preview } from "vite";

// The whole app without an account, in a browser that can only reach
// localhost (see playwright.config.ts). It serves the build itself because
// Playwright's setOffline leaves the service worker online: stopping the
// server is what really takes the app offline.
const WEB_ROOT = path.join(import.meta.dirname, "..");
const FIRST_PORT = 4230;
const SURAH = 112;
const SURAH_DATA = `/data/quran/${SURAH}.json`;
const REFLECTION = "A test reflection about patience.";

const verses: { arabic: string; translation: string }[] = JSON.parse(
  readFileSync(path.join(WEB_ROOT, "public", SURAH_DATA), "utf-8")
);

async function expectSurahToRead(page: Page) {
  for (const { arabic, translation } of verses) {
    await expect(page.getByText(arabic, { exact: true })).toBeVisible();
    await expect(page.getByText(translation, { exact: true })).toBeVisible();
  }
}

test("read, reflect and come back offline", async ({
  context,
  page,
}, testInfo) => {
  const port = FIRST_PORT + testInfo.parallelIndex;
  const server = await preview({
    preview: { host: "localhost", port, strictPort: true },
    root: WEB_ROOT,
  });
  const app = `http://localhost:${port}`;

  await page.goto(`${app}/read`);
  await expect
    .poll(
      () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
      {
        message: "the service worker should control the page",
        timeout: 30_000,
      }
    )
    .toBe(true);

  await page.getByRole("link", { name: `Surah ${SURAH},` }).click();
  await expectSurahToRead(page);

  await page.goto(`${app}/checkin`);
  await page
    .getByRole("button", { name: "Just show me today’s verse" })
    .click();
  await page
    .getByLabel("What stays with you from this verse?")
    .fill(REFLECTION);
  await page.getByRole("button", { name: "Keep in journal" }).click();
  await expect(page.getByText("Kept in your journal")).toBeVisible();

  await page.goto(`${app}/journal`);
  await page.reload();
  await expect(page.getByText(REFLECTION, { exact: true })).toBeVisible();

  // The page can show a surah just before its offline copy is stored.
  await expect
    .poll(
      () =>
        page.evaluate(
          async (url) => Boolean(await caches.match(url)),
          SURAH_DATA
        ),
      { message: "the surah should be stored for offline reading" }
    )
    .toBe(true);
  await context.setOffline(true);
  await server.close();
  // A new address is never in the cache, so this fails only when the service
  // worker is offline too.
  const network = await page.evaluate(
    (url) =>
      fetch(url).then(
        () => "online",
        () => "offline"
      ),
    `${SURAH_DATA}?not-cached`
  );
  expect(network).toBe("offline");

  await page.goto(`${app}/read/${SURAH}`);
  await expectSurahToRead(page);
  await page.goto(`${app}/journal`);
  await expect(page.getByText(REFLECTION, { exact: true })).toBeVisible();
});

test("the welcome page leads into the app, and / stays Home", async ({
  page,
}, testInfo) => {
  const port = FIRST_PORT + 10 + testInfo.parallelIndex;
  const server = await preview({
    preview: { host: "localhost", port, strictPort: true },
    root: WEB_ROOT,
  });
  const app = `http://localhost:${port}`;
  const front = page.getByRole("heading", { name: /Sit with one surah/u });
  const home = page.getByRole("navigation", { name: "Sidebar navigation" });

  await page.goto(`${app}/`);
  await expect(home).toBeVisible();
  await expect(front).toBeHidden();

  await page.goto(`${app}/welcome`);
  await expect(front).toBeVisible();
  await page.getByRole("link", { name: "Start reading" }).click();
  await expect(home).toBeVisible();
  await expect(front).toBeHidden();
  await server.close();
});

/** Wait until the page stops moving, then say how far down it is. */
async function settledScroll(page: Page): Promise<number> {
  let last = -1;
  await expect
    .poll(async () => {
      const y = await page.evaluate(() => window.scrollY);
      const still = y === last;
      last = y;
      return still;
    })
    .toBe(true);
  return last;
}

test("Back and Forward return to the same place", async ({ page }) => {
  const at = async (y: number) =>
    expect
      .poll(async () => Math.abs((await settledScroll(page)) - y))
      .toBeLessThan(3);

  await page.goto("/read");
  const link = page.getByRole("link", { name: "Surah 100," });
  await link.scrollIntoViewIfNeeded();
  const list = await settledScroll(page);
  expect(list).toBeGreaterThan(1000);

  await link.click();
  await expect(page.locator("#v1")).toBeVisible();
  await at(0);
  await page.locator("#v9").scrollIntoViewIfNeeded();
  const verse = await settledScroll(page);
  expect(verse).toBeGreaterThan(100);

  await page.goBack();
  await at(list);
  await page.goForward();
  await at(verse);

  await page.getByRole("button", { name: "Text size" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goBack();
  await at(list);
});

test("a reloaded verse link still opens at its verse", async ({ page }) => {
  await page.goto("/read/18?v=50");
  const verse = page.locator("#v50");
  await expect(verse).toBeInViewport();
  const top = await settledScroll(page);
  expect(top).toBeGreaterThan(1000);

  await page.reload();
  await expect(verse).toBeInViewport();
  expect(Math.abs((await settledScroll(page)) - top)).toBeLessThan(3);
});

test("Skip to main content doesn't go to an old place", async ({ page }) => {
  await page.goto("/read");
  await page.getByRole("link", { name: "Surah 100," }).scrollIntoViewIfNeeded();
  expect(await settledScroll(page)).toBeGreaterThan(1000);
  const menu = page.getByRole("navigation", { name: "Sidebar navigation" });
  await menu.getByRole("link", { name: "Home" }).click();
  await menu.getByRole("link", { name: "Read" }).click();
  await expect.poll(() => settledScroll(page)).toBe(0);

  await page.getByRole("link", { name: "Skip to main content" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main-content$/u);
  expect(await settledScroll(page)).toBeLessThan(200);
});

test("words can be added to a reflection that was only a feeling", async ({
  page,
}) => {
  await page.goto("/tadabbur/18?v=104");
  await page.getByRole("button", { exact: true, name: "Hopeful" }).click();
  await page.getByRole("button", { name: "Keep in journal" }).click();
  const kept = page.getByRole("region", { name: "Your reflection" });
  await expect(kept.getByRole("listitem")).toHaveText(["Hopeful"]);
  await expect(page.getByText("There are no right answers")).toHaveCount(0);

  await page.goto("/journal");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(1);
  await cards.getByRole("link", { name: "Add a few words" }).click();
  await expect(
    page.getByRole("button", { exact: true, name: "Hopeful" })
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByLabel("Say more about how it made you feel")
    .fill("Effort can feel right and still be lost.");
  // A reload keeps the draft, and what it replaces.
  await page.reload();
  await page.getByRole("button", { name: "Keep in journal" }).click();
  await expect(kept).toContainText("Effort can feel right");

  await page.goto("/journal");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Effort can feel right");
  await expect(cards.getByRole("listitem")).toHaveText(["Hopeful"]);
  await expect(
    cards.getByRole("link", { name: "Add a few words" })
  ).toHaveCount(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the page says what MindfulVerse is and how to write to it", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("#splash")).toBeHidden();
    await expect(
      page.getByRole("link", { name: "mindfulverse.app@gmail.com" })
    ).toBeVisible();

    const schema = await page
      .locator('script[type="application/ld+json"]')
      .textContent();
    expect(JSON.parse(schema ?? "")["@graph"]).toHaveLength(3);
  });
});

test("the app replaces the introduction when it starts", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#splash")).toHaveCount(0);
  await expect(page.locator("#intro")).toHaveCount(0);
  await expect(page.locator("#main-content")).toHaveCount(1);
});

test("the introduction can't be reached while the app loads", async ({
  page,
}) => {
  await page.route("**/assets/index-*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#splash")).toBeVisible();
  await expect(page.locator("#intro")).toBeHidden();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator("#intro a:focus")).toHaveCount(0);
});

test("the share kit's images save and its messages copy", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/share");
  const saves = page.getByRole("link", { name: /^Save /u });
  await expect(saves).toHaveCount(22);
  for (const link of await saves.all()) {
    const href = await link.getAttribute("href");
    const file = await page.request.get(href ?? "");
    expect(file.headers()["content-type"]).toMatch(
      /^(?:image\/png|video\/mp4|application\/pdf)$/u
    );
  }
  await page.getByRole("button", { name: "Copy message: For a group" }).click();
  await expect(page.getByText("Copied", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "https://mindfulverse.app/circles"
  );
  const messages = await page.locator(".share-message").allTextContents();
  expect(messages).toHaveLength(5);
  for (const text of messages) {
    const link = new URL(/https:\S+$/u.exec(text)?.[0] ?? "");
    await page.goto(link.pathname);
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(page).not.toHaveTitle(/Not found/u);
  }
});

test("Your surah on Home follows real pondering, and Not now puts it aside", async ({
  page,
}) => {
  const card = page.getByRole("region", { name: "Your surah" });
  const ready = page.getByRole("heading", {
    name: /^Begin with a surah|^Continue/u,
  });

  await page.goto("/tadabbur/18?v=104");
  await expect(page.getByText("Al-Kahf, 18:104")).toBeVisible();
  await page.goto("/");
  await expect(ready).toBeVisible();
  await expect(card).toHaveCount(0);

  await page.goto("/tadabbur/18?v=104");
  await page.getByRole("button", { name: "Previous verse" }).click();
  await expect(page.getByText("Al-Kahf, 18:103")).toBeVisible();
  await page.goto("/");
  await expect(card).toContainText("Verse 103 of 110");
  await page.getByRole("button", { name: /^Not now/u }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(ready).toBeVisible();
  await expect(card).toHaveCount(0);

  await page.goto("/tadabbur/103?v=2");
  await page.getByRole("button", { name: "Next verse" }).click();
  await page.goto("/");
  await expect(card).toContainText("Verse 3 of 3");
  await card.getByRole("link", { exact: true, name: "Continue" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await page.goto("/");
  await expect(ready).toBeVisible();
  await expect(card).toHaveCount(0);
});
