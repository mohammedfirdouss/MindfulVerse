// Captures Home with the week-later follow-up card showing, from the live
// site. A test reflection from eight days ago (with an action) is seeded in
// this browser's localStorage only; the backend is answered with empty data,
// so nothing is written anywhere and no account is used.
//
// Usage: node scripts/capture-followup.mjs [webBase]
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(import.meta.dirname, "../../web/"));
const { chromium } = require("playwright");

const WEB = process.argv[2] ?? "https://mindfulverse.app";
const HOST = new URL(WEB).hostname;
const OUT = join(import.meta.dirname, "../public/screens/three");
mkdirSync(OUT, { recursive: true });

const NOW = new Date(2026, 11, 4, 8, 30).getTime();
const DAY = 86_400_000;

const browser = await chromium.launch();
const ctx = await browser.newContext({
  deviceScaleFactor: 3,
  hasTouch: true,
  isMobile: true,
  reducedMotion: "reduce",
  serviceWorkers: "block",
  viewport: { height: 844, width: 390 },
});
await ctx.clock.setFixedTime(NOW);
await ctx.route(
  (url) => url.hostname !== HOST && url.hostname !== "fonts.gstatic.com",
  (route) => {
    const url = new URL(route.request().url());
    if (!url.hostname.endsWith("insforge.app")) {
      return route.abort();
    }
    return route.fulfill({
      body: "[]",
      contentType: "application/json",
      status: 200,
    });
  }
);
await ctx.addInitScript(
  ({ now, day }) => {
    if (sessionStorage.getItem("__seeded")) {
      return;
    }
    sessionStorage.setItem("__seeded", "1");
    localStorage.clear();
    localStorage.setItem("mindfulverse.installDismissed.v1", "1");
    localStorage.setItem("mindfulverse.theme.v1", "light");
    localStorage.setItem(
      "mindfulverse.journal.v1",
      JSON.stringify([
        {
          body: "Takeaway: Ease is already on its way.\n\nAction: Call my mother and check on her",
          context: { kind: "tadabbur", ref: "94:5" },
          createdAt: now - 8 * day,
          id: "seed-followup-1",
          prompt: "Tadabbur on 94:5",
        },
      ])
    );
    const visits = [];
    for (let i = 8; i >= 1; i -= 1) {
      visits.push(new Date(now - i * day).toISOString().slice(0, 10));
    }
    localStorage.setItem("mindfulverse.visits.v1", JSON.stringify(visits));
  },
  { day: DAY, now: NOW }
);
const page = await ctx.newPage();
page.on("pageerror", (e) => console.warn("  page error:", e.message));
await page.goto(`${WEB}/`);
await page.waitForLoadState("networkidle").catch(() => {});
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(2000);
const text = await page.evaluate(() => document.body.textContent);
const found = /did you|a week/iu.test(text);
console.log("follow-up visible:", found);
const card = page
  .locator("section, div")
  .filter({ hasText: "Call my mother" })
  .last();
if (await card.count()) {
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -140));
  await page.waitForTimeout(600);
}
await page.screenshot({ path: join(OUT, "followup-home.png") });
console.log(text.slice(0, 600).replaceAll(/\n+/gu, " | "));
await browser.close();
