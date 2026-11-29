// Captures the screens for "Understand it before you reflect" on Surah
// Al-Kahf, from the live site: a verse's long commentary (a tall capture the
// video glides through), the introduction folded into its sections and with
// "Why it was revealed" open, "The surah in brief" open with one part open,
// "Just write" on a verse, and the end of the surah with a passage chosen in
// "Reflect on the whole surah". No account is used: the backend is answered
// with empty data, so nothing is written anywhere. Test data lives only in
// this browser's localStorage.
//
// Usage: node scripts/capture-understand.mjs [webBase]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(import.meta.dirname, "../../web/"));
const { chromium } = require("playwright");

const WEB = process.argv[2] ?? "https://mindfulverse.app";
const HOST = new URL(WEB).hostname;
const OUT = join(import.meta.dirname, "../public/screens/three");
mkdirSync(OUT, { recursive: true });

const NOW = new Date(2026, 10, 29, 9, 30).getTime();
const SURAH = 18;
/** "When the youths took refuge in the cave", whose commentary is long. */
const CAVE = 10;
/** Height of the tall commentary capture the video glides through. */
const WALL_HEIGHT = 2600;

const browser = await chromium.launch();
const layout = {};

async function open(height = 844) {
  const ctx = await browser.newContext({
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
    serviceWorkers: "block",
    viewport: { height, width: 390 },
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
  return { ctx, page };
}

async function settle(page, ms = 1400) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}

async function shot(page, name) {
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  console.log("saved", name);
}

/** A locator's box in viewport CSS px, rounded. */
async function rect(locator) {
  const b = await locator.boundingBox();
  return {
    h: Math.round(b.height),
    w: Math.round(b.width),
    x: Math.round(b.x),
    y: Math.round(b.y),
  };
}

/** Scroll so `locator` sits `top` px below the viewport's top edge. */
async function scrollTo(page, locator, top) {
  await locator.evaluate((el, t) => {
    const y = el.getBoundingClientRect().top + window.scrollY - t;
    window.scrollTo(0, Math.max(0, y));
  }, top);
  await page.waitForTimeout(400);
}

// 1. The long commentary on 18:10, as one tall capture.
{
  const { ctx, page } = await open(WALL_HEIGHT);
  await page.goto(`${WEB}/tadabbur/${SURAH}?v=${CAVE}`);
  await settle(page);
  const toggle = page.getByRole("button", { name: /Read the commentary/u });
  await toggle.click();
  await settle(page, 1800);
  const body = page.locator(".tafsir").first();
  await scrollTo(page, body, 60);
  await shot(page, "understand-wall");
  await ctx.close();
}

// 2. The introduction, folded, then "When it was revealed" open (Al-Kahf's
// introduction has no background section).
// 3. "The surah in brief", open, then one part open.
{
  const { ctx, page } = await open();
  await page.goto(`${WEB}/tadabbur/${SURAH}`);
  await settle(page);
  const why = page.locator("details.fold > summary", {
    hasText: "When it was revealed",
  });
  await scrollTo(page, page.getByText("About this surah"), 80);
  layout.understandWhy = await rect(why);
  await shot(page, "understand-intro");
  await why.click();
  await page.waitForTimeout(500);
  await shot(page, "understand-why");
  await why.click();
  await page.waitForTimeout(300);

  const brief = page.locator(".in-brief-fold > summary");
  await scrollTo(page, brief, 120);
  layout.understandBrief = await rect(brief);
  await shot(page, "understand-brief-folded");
  await brief.click();
  await page.waitForTimeout(500);
  await scrollTo(page, brief, 120);
  await shot(page, "understand-brief-open");
  const part = page.locator(".in-brief-fold details.fold > summary").nth(1);
  layout.understandPart = await rect(part);
  await part.click();
  await page.waitForTimeout(500);
  await scrollTo(page, part, 120);
  layout.understandPartOpen = await rect(part);
  await shot(page, "understand-part");
  await ctx.close();
}

// 4. "Just write" on 18:10: the questions, then the open box (typed in the
// video).
{
  const { ctx, page } = await open();
  await page.goto(`${WEB}/tadabbur/${SURAH}?v=${CAVE}`);
  await settle(page);
  const just = page.getByRole("button", { name: "Just write" });
  await scrollTo(page, just, 660);
  layout.understandJust = await rect(just);
  await shot(page, "understand-questions");
  await just.click();
  await page.waitForTimeout(500);
  const box = page.locator("textarea").first();
  await scrollTo(page, page.getByText("Your tadabbur"), 140);
  layout.understandBox = await rect(box);
  await shot(page, "understand-write");
  await ctx.close();
}

// 5. The end of the surah: "Reflect on the whole surah", then a passage
// chosen.
{
  const { ctx, page } = await open();
  await page.goto(`${WEB}/tadabbur/${SURAH}?v=110`);
  await settle(page);
  await page.getByRole("button", { name: "Finish" }).click();
  await settle(page, 1200);
  const select = page.locator("select.sr-select");
  await scrollTo(page, page.getByText("Reflect on the whole surah"), 160);
  layout.understandSelect = await rect(select);
  await shot(page, "understand-reflect");
  const options = await select
    .locator("option")
    .evaluateAll((os) => os.map((o) => [o.value, o.textContent]));
  const cave =
    options.find(([, label]) => /cave/iu.test(label ?? "")) ?? options[1];
  await select.selectOption(cave[0]);
  await page.waitForTimeout(500);
  await scrollTo(page, page.getByText("Reflect on the whole surah"), 160);
  await shot(page, "understand-chosen");
  layout.understandChoice = cave[1];
  await ctx.close();
}

writeFileSync(
  join(OUT, "understand-layout.json"),
  `${JSON.stringify(layout, null, 2)}\n`
);
console.log(layout);
await browser.close();
