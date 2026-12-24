// Captures the screens for TafsirSaadi: Ayat al-Kursi in the reader, its
// Deeper look in Ibn Kathir and then as-Sa'di, as-Sa'di's whole text as one
// tall strip, a passage he explains together (44:43 to 44:50), and the same
// tabs in surah Tadabbur and a theme session on the website. Made-up data
// only, and every request that isn't for the local app is dropped.
//
// Needs the web preview (stop it afterwards):
//   cd apps/web && npx vite build && npx vite preview --port 4197
// Usage: node scripts/capture-tafsir.mjs [localhost site]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(import.meta.dirname, "../../web/"));
const { chromium } = require("playwright");

const SITE = process.argv[2] ?? "http://localhost:4197";
const OUT = join(import.meta.dirname, "../public/screens/tafsir");
mkdirSync(OUT, { recursive: true });

const NOW = new Date(2026, 11, 18, 9, 30).getTime();
const SESSION = "gods-mercy";
const LAYOUT = {};
// The word meanings are by permission for the app only, so they are never filmed.
const HIDE_WORDS = ".verse-words { display: none !important }";

const browser = await chromium.launch({ args: ["--mute-audio"] });

async function open(tafsir, desktop = false) {
  const ctx = await browser.newContext({
    deviceScaleFactor: desktop ? 2 : 3,
    hasTouch: !desktop,
    isMobile: !desktop,
    reducedMotion: "reduce",
    serviceWorkers: "block",
    viewport: desktop
      ? { height: 800, width: 1280 }
      : { height: 844, width: 390 },
  });
  await ctx.clock.setFixedTime(NOW);
  await ctx.route(
    (url) => !["localhost", "127.0.0.1"].includes(url.hostname),
    (route) => route.abort()
  );
  await ctx.addInitScript((choice) => {
    localStorage.setItem("mindfulverse.theme.v1", "light");
    localStorage.setItem("mindfulverse.installDismissed.v1", "1");
    localStorage.setItem("mindfulverse.tafsir.v1", choice);
  }, tafsir);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.warn("  page error:", e.message));
  return page;
}

async function go(page, path) {
  await page.goto(`${SITE}${path}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: HIDE_WORDS });
  await page.waitForTimeout(2600); // let the deep-link flash fade
}

async function shot(page, name) {
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  console.log("saved", name);
}

/** Viewport rect of the first match (CSS px), stored under `name`. */
async function measure(page, name, locator) {
  LAYOUT[name] = await locator.first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { h: r.height, w: r.width, x: r.left, y: r.top };
  });
}

/** Scrolls whatever holds `locator` so its top sits `top` px down. */
const scrollTo = (locator, top) =>
  locator.first().evaluate((el, y) => {
    let box = el.parentElement;
    while (
      box &&
      !(
        /auto|scroll/u.test(getComputedStyle(box).overflowY) &&
        box.scrollHeight > box.clientHeight
      )
    ) {
      box = box.parentElement;
    }
    const by = el.getBoundingClientRect().top - y;
    if (box) {
      box.scrollTop += by;
    } else {
      window.scrollBy(0, by);
    }
  }, top);

const tabs = (page) => page.locator(".tafsir-choice");
const saadiTab = (page) =>
  page.getByRole("button", { name: "As-Sa’di (Arabic)" });

// ---- Ayat al-Kursi in the reader, then Deeper look in each tafsir ----
let page = await open("ibn-kathir");
await go(page, "/read/2?v=255");
await shot(page, "reader");
await page.getByRole("button", { name: "Deeper look at 2:255" }).click();
await page.locator(".sheet").waitFor();
await shot(page, "sheet");
await page.locator(".related-topic").last().click();
await page.locator(".tafsir p").nth(2).waitFor();
await scrollTo(tabs(page), 150);
await measure(page, "tabs", tabs(page));
await measure(page, "saadiTab", saadiTab(page));
await shot(page, "ibn-kathir");
await saadiTab(page).click();
await page.locator(".tafsir-ar p").first().waitFor();
await scrollTo(tabs(page), 150);
await measure(page, "arabic", page.locator(".tafsir-ar"));
await measure(page, "body", page.locator(".sheet-body"));
await shot(page, "saadi");

// As-Sa'di's whole text on 2:255 as one tall strip, for the slow scroll.
await page.setViewportSize({ height: 4200, width: 390 });
await page.waitForTimeout(800);
await page
  .locator(".tafsir-ar")
  .screenshot({ path: join(OUT, "saadi-strip.png") });
await measure(page, "strip", page.locator(".tafsir-ar"));
console.log("saved saadi-strip");
await page.context().close();

// ---- A passage as-Sa'di explains together ----
page = await open("saadi");
await go(page, "/read/44?v=43");
await page.getByRole("button", { name: "Deeper look at 44:43" }).click();
await page.locator(".related-topic").last().click();
await page.locator(".tafsir-ar p").first().waitFor();
await page.locator(".tafsir-group").waitFor();
await page.waitForTimeout(1500);
await scrollTo(
  page.locator(".deeper-heading", { hasText: "As-Sa’di on" }),
  150
);
await measure(
  page,
  "groupHeading",
  page.locator(".deeper-heading", { hasText: "As-Sa’di on" })
);
await measure(page, "group", page.locator(".tafsir-group"));
await shot(page, "group");

// ---- Surah Tadabbur on the phone ----
await go(page, "/tadabbur/2?v=255");
await page.locator(".commentary-open.tad-word").click();
await page.locator(".tafsir-ar p").first().waitFor();
await scrollTo(tabs(page), 140);
await shot(page, "tadabbur");
await page.context().close();

// ---- A theme session on the website ----
page = await open("saadi", true);
await go(page, `/sessions/${SESSION}`);
await page.getByRole("button", { name: "Begin" }).click();
await page.getByRole("button", { name: "Read the commentary" }).click();
await page.locator(".tafsir-ar p").first().waitFor();
await page.waitForTimeout(1500);
await scrollTo(tabs(page), 230);
await shot(page, "desktop-session");
await page.context().close();

writeFileSync(join(OUT, "layout.json"), `${JSON.stringify(LAYOUT, null, 2)}\n`);
console.log("saved layout.json");
await browser.close();
