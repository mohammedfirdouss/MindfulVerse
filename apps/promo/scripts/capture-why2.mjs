// Captures the real screens for the detailed "Why MindfulVerse exists"
// carousel from the live site, at phone size (390x844, 3x). Only this
// browser's localStorage is seeded; backend calls are answered locally with
// plausible data, so nothing is written anywhere and no account is used. The
// circle shown is made up (code "zzzzzz", not a real circle).
//
// Also writes why2-layout.json: the on-screen boxes (capture px) of the parts
// each slide magnifies.
//
// Usage: node scripts/capture-why2.mjs [webBase]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(import.meta.dirname, "../../web/"));
const { chromium } = require("playwright");

const WEB = process.argv[2] ?? "https://mindfulverse.app";
const ONLY = process.argv[3] ?? "";
const HOST = new URL(WEB).hostname;
const OUT = join(import.meta.dirname, "../public/screens/three");
mkdirSync(OUT, { recursive: true });
const SCALE = 3;
const layout = {};

const NOW = new Date(2026, 11, 4, 8, 30).getTime();
const FAKE_CIRCLE = {
  code: "zzzzzz",
  name: "Family Friday circle",
  surah: 18,
  updatedAt: NOW - 86_400_000,
  verse: 1,
  verseEnd: 12,
};

/** A plausible answer for each backend call; never touches the real one. */
function fakeBackend(url) {
  const path = url.pathname;
  if (path.includes("get_circle")) {
    return [
      {
        code: FAKE_CIRCLE.code,
        name: FAKE_CIRCLE.name,
        surah: FAKE_CIRCLE.surah,
        updated_at: new Date(FAKE_CIRCLE.updatedAt).toISOString(),
        verse: FAKE_CIRCLE.verse,
        verse_end: FAKE_CIRCLE.verseEnd,
      },
    ];
  }
  if (path.includes("circle_week_count")) {
    return 4;
  }
  if (/circle_member|members|circle_count/u.test(path)) {
    return 6;
  }
  return [];
}

const browser = await chromium.launch();

async function context(seed) {
  const ctx = await browser.newContext({
    deviceScaleFactor: SCALE,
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
      console.log("  backend:", route.request().method(), url.pathname);
      return route.fulfill({
        body: JSON.stringify(fakeBackend(url)),
        contentType: "application/json",
        status: 200,
      });
    }
  );
  await ctx.addInitScript(
    ({ extra }) => {
      if (sessionStorage.getItem("__seeded")) {
        return;
      }
      sessionStorage.setItem("__seeded", "1");
      localStorage.clear();
      localStorage.setItem("mindfulverse.installDismissed.v1", "1");
      localStorage.setItem("mindfulverse.theme.v1", "light");
      for (const [k, v] of Object.entries(extra)) {
        localStorage.setItem(k, v);
      }
    },
    { extra: seed }
  );
  return ctx;
}

async function settle(page, ms = 1500) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}

/** Box of the first element matching `selector` (and `text`), capture px. */
async function box(page, name, selector, text) {
  let loc = page.locator(selector);
  if (text) {
    loc = loc.filter({ hasText: text });
  }
  const b = await loc
    .first()
    .boundingBox({ timeout: 4000 })
    .catch(() => null);
  if (!b) {
    console.warn(`  no box for ${name}`);
    return;
  }
  layout[name] = {
    h: Math.round(b.height * SCALE),
    w: Math.round(b.width * SCALE),
    x: Math.round(b.x * SCALE),
    y: Math.round(b.y * SCALE),
  };
}

async function shot(page, file) {
  await page.screenshot({ path: join(OUT, file) });
  console.log("captured", file);
}

if (ONLY === "extra") {
  const ectx = await context({});
  const ep = await ectx.newPage();
  await ep.goto(`${WEB}/checkin`);
  await settle(ep);
  await ep.getByRole("button", { name: "Grateful", exact: true }).click();
  await settle(ep, 1200);
  await ep.evaluate(() => window.scrollTo(0, 0));
  await ep.waitForTimeout(600);
  await box(ep, "chipsPicked", ".ci-chips");
  await shot(ep, "why2-checkin-chips.png");
  await ep.goto(`${WEB}/tadabbur/12`);
  await settle(ep);
  await ep.locator(".in-brief-fold > summary").first().click();
  await ep.waitForTimeout(500);
  await ep
    .locator(".tad-about")
    .first()
    .evaluate((e) => {
      e.scrollIntoView({ block: "start" });
      window.scrollBy(0, -20);
    });
  await ep.waitForTimeout(600);
  await box(ep, "aboutCard", ".tad-about");
  await box(ep, "briefCard2", ".in-brief");
  await shot(ep, "why2-understand.png");
  await ectx.close();
  await browser.close();
  console.log(JSON.stringify(layout));
  process.exit(0);
}
if (ONLY !== "circles") {
  const ctx = await context({});
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.warn("  page error:", e.message));

  // Check-in: a feeling chosen and its verses showing.
  await page.goto(`${WEB}/checkin`);
  await settle(page);
  await page.getByRole("button", { name: "Grateful", exact: true }).click();
  await settle(page, 1200);
  const verses = page
    .locator("section, div")
    .filter({ hasText: "Verses on gratitude" })
    .last();
  await verses.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const h = [...document.querySelectorAll("h2,h3,p")].find((e) =>
      /Verses on gratitude/u.test(e.textContent ?? "")
    );
    h?.scrollIntoView({ block: "start" });
    window.scrollBy(0, -150);
  });
  await page.waitForTimeout(700);
  await box(page, "checkinChips", ".ci-chips");
  await box(page, "checkinVerses", "h2,h3,p", "Verses on gratitude");
  await shot(page, "why2-checkin.png");

  // Yusuf's introduction with "Why it was revealed" open.
  await page.goto(`${WEB}/tadabbur/12`);
  await settle(page);
  const why = page
    .locator("details.fold > summary", { hasText: "Why it was revealed" })
    .first();
  await why.click();
  await page.waitForTimeout(600);
  await why.evaluate((e) => {
    e.scrollIntoView({ block: "start" });
    window.scrollBy(0, -110);
  });
  await page.waitForTimeout(600);
  await box(page, "introWhy", "details.fold[open]");
  await box(page, "introCard", ".tad-about");
  await shot(page, "why2-intro.png");

  // The surah in brief, one part open.
  await page.goto(`${WEB}/tadabbur/12`);
  await settle(page);
  const brief = page.locator(".in-brief-fold > summary").first();
  await brief.click();
  await page.waitForTimeout(500);
  const part = page
    .locator(".in-brief-fold .intro-sections details.fold > summary")
    .first();
  await part.click();
  await page.waitForTimeout(600);
  await brief.evaluate((e) => {
    e.scrollIntoView({ block: "start" });
    window.scrollBy(0, -40);
  });
  await page.waitForTimeout(600);
  await box(page, "briefCard", ".in-brief");
  await shot(page, "why2-brief.png");

  // Deeper look on Ash-Sharh 94:5: word by word, In short, Mentioned elsewhere.
  await page.goto(`${WEB}/read/94?v=5`);
  await settle(page, 2000);
  await page
    .getByRole("button", { name: /Deeper look/u })
    .nth(4)
    .click();
  await settle(page, 2000);
  await box(page, "deeperWords", ".sheet section[aria-label='Word by word']");
  await box(
    page,
    "deeperElsewhere",
    ".sheet section[aria-label='Mentioned elsewhere']"
  );
  await shot(page, "why2-deeper-top.png");
  await page.evaluate(() => {
    const s = document.querySelector(
      ".sheet section[aria-label='Mentioned elsewhere']"
    );
    s?.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(800);
  await box(
    page,
    "deeperElsewhere2",
    ".sheet section[aria-label='Mentioned elsewhere']"
  );
  await box(page, "deeperIbnKathir", ".sheet h3", "Ibn Kathir");
  await shot(page, "why2-deeper-mid.png");

  // The reflection questions on a verse.
  await page.goto(`${WEB}/tadabbur/12?v=4`);
  await settle(page, 2000);
  await page.evaluate(() => {
    const q = document.querySelector(".tad-reflect");
    q?.scrollIntoView({ block: "start" });
    window.scrollBy(0, -20);
  });
  await page.waitForTimeout(700);
  await box(page, "reflect", ".tad-reflect");
  await shot(page, "why2-reflect.png");

  // Tadabbur, By theme.
  await page.goto(`${WEB}/sessions`);
  await settle(page, 2000);
  await page.evaluate(() => {
    const h = [...document.querySelectorAll("h2")].find((e) =>
      /By theme/u.test(e.textContent ?? "")
    );
    h?.scrollIntoView({ block: "start" });
    window.scrollBy(0, -30);
  });
  await page.waitForTimeout(700);
  await box(page, "themes", "section", "By theme");
  await shot(page, "why2-themes.png");

  // Verses by topic, filtered.
  await page.goto(`${WEB}/topics?q=patience`);
  await settle(page, 2500);
  await box(page, "topicsHeader", "header");
  await shot(page, "why2-topics.png");
  await ctx.close();
}

// Circles: one made-up joined circle (a separate browser context).
const cctx = await context({
  "mindfulverse.circles.v2": JSON.stringify([FAKE_CIRCLE]),
});
const cpage = await cctx.newPage();
cpage.on("pageerror", (e) => console.warn("  page error:", e.message));
await cpage.goto(`${WEB}/circles`);
await settle(cpage, 2500);
// Open "Questions for when you meet" so the circle's real questions show.
await cpage.locator("details.circle-discuss > summary").first().click();
await cpage.waitForTimeout(700);
await box(cpage, "circleDiscuss", "details.circle-discuss");
await box(cpage, "circleCard", "section, article", "Family Friday circle");
await shot(cpage, "why2-circles.png");
console.log(
  (
    await cpage.evaluate(
      () => document.querySelector("main")?.textContent ?? ""
    )
  )
    .slice(0, 700)
    .replaceAll(/\n+/gu, " | ")
);
await cctx.close();

await browser.close();
if (ONLY !== "circles") {
  writeFileSync(
    join(OUT, "why2-layout.json"),
    `${JSON.stringify(layout, null, 2)}\n`
  );
}
console.log(JSON.stringify(layout));
