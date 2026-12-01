// Captures the screens for "Forty-three more": Ar-Rum 30:24 in the reader,
// its Deeper look with "Mentioned elsewhere", the "Rain" topic opened and
// scrolled to "Show all", and the reader landing on Al-Baqarah 2:22 after a
// tap. No account is used: the backend is answered with empty data, so
// nothing is written anywhere.
//
// Usage: node scripts/capture-rain.mjs [webBase]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(import.meta.dirname, "../../web/"));
const { chromium } = require("playwright");

const WEB = process.argv[2] ?? "https://mindfulverse.app";
const HOST = new URL(WEB).hostname;
const OUT = join(import.meta.dirname, "../public/screens/three");
mkdirSync(OUT, { recursive: true });

const NOW = new Date(2026, 11, 1, 9, 30).getTime();
const browser = await chromium.launch();
const layout = {};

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
await ctx.addInitScript(() => {
  if (sessionStorage.getItem("__seeded")) {
    return;
  }
  sessionStorage.setItem("__seeded", "1");
  localStorage.clear();
  localStorage.setItem("mindfulverse.installDismissed.v1", "1");
  localStorage.setItem("mindfulverse.theme.v1", "light");
});
const page = await ctx.newPage();
page.on("pageerror", (e) => console.warn("  page error:", e.message));

async function settle(ms = 1400) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}
async function shot(name) {
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  console.log("saved", name);
}
async function rect(locator) {
  const b = await locator.boundingBox();
  return {
    h: Math.round(b.height),
    w: Math.round(b.width),
    x: Math.round(b.x),
    y: Math.round(b.y),
  };
}

// 1. The verse in the reader.
await page.goto(`${WEB}/read/30?v=24`);
await settle(2200);
const verse = page.locator("#v24");
await verse.evaluate((el) => {
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 150);
});
await page.waitForTimeout(1600);
layout.rainVerse = await rect(verse.locator(".translation").first());
await shot("rain-verse");

// 2. Deeper look, scrolled to "Mentioned elsewhere".
await verse.getByRole("button", { name: "Deeper look" }).click();
await settle(2000);
const sheet = page.locator(".sheet");
const topic = sheet.locator(".related-topic", { hasText: "Rain" });
const label = (await topic.textContent()).replace(/\s*\+\s*$/u, "").trim();
layout.rainLabel = label;
/** Scroll the sheet so `locator` sits `top` px below the viewport's top. */
async function sheetScrollTo(locator, top) {
  await locator.evaluate((el, t) => {
    let p = el.parentElement;
    while (p && !/(auto|scroll)/u.test(getComputedStyle(p).overflowY)) {
      p = p.parentElement;
    }
    if (p) {
      p.scrollTop += el.getBoundingClientRect().top - t;
    }
  }, top);
  await page.waitForTimeout(400);
}
await sheetScrollTo(sheet.getByText("Mentioned elsewhere"), 300);
layout.rainTopic = await rect(topic);
await shot("rain-sheet");

// 3. The topic open, scrolled through, then "Show all".
await topic.click();
await settle(1800);
await sheetScrollTo(topic, 160);
layout.rainOpen = await rect(topic);
await shot("rain-list-1");
const items = sheet.locator(".related-verses li");
const count = await items.count();
await sheetScrollTo(items.nth(Math.min(5, count - 1)), 160);
await shot("rain-list-2");
const showAll = sheet.getByRole("button", { name: /Show all \d+ verses/u });
await sheetScrollTo(showAll, 560);
layout.rainShowAll = await rect(showAll);
layout.rainShowAllLabel = await showAll.textContent();
await shot("rain-show-all");
await showAll.click();
await page.waitForTimeout(600);

// 4. Tap Al-Baqarah 2:22 and land on it.
const link = sheet.locator(".related-verses a", { hasText: "2:22" });
await sheetScrollTo(link, 420);
layout.rainLink = await rect(link);
layout.rainLinkLabel = await link.textContent();
await shot("rain-link");
await link.click();
await page.waitForURL(/\/read\/2\?v=22/u);
await settle(1800);
const landed = page.locator("#v22");
layout.rainLanded = await rect(landed.locator(".translation").first());
await shot("rain-landed");

writeFileSync(
  join(OUT, "rain-layout.json"),
  `${JSON.stringify(layout, null, 2)}\n`
);
console.log(layout);
await browser.close();
