// Captures the app screens for the "In groups" video (Az-Zumar 39:71-73):
// Tadabbur opened on 39:71, the About this surah panel on Az-Zumar, and step 1
// of the reflection with Hopeful chosen and a short note typed. The
// word-by-word list is hidden in every capture. Every request that is not for
// the local preview (including a build pointed at localhost:7130) is answered
// with empty test data or dropped, and logged, so nothing reaches the backend.
//
// Needs the web preview, built against a local backend (stop it afterwards):
//   VITE_INSFORGE_URL=http://localhost:7130 VITE_INSFORGE_ANON_KEY=test npm run build
//   npx vite preview --config apps/web/vite.config.ts --port 4300 --strictPort apps/web
// Usage: node scripts/capture-groups.mjs [webBase]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(import.meta.dirname, "../../web/"));
const { chromium } = require("playwright");

const WEB = process.argv[2] ?? "http://localhost:4300";
const WEB_HOST = new URL(WEB).host;
const OUT = join(import.meta.dirname, "../public/screens/groups");
mkdirSync(OUT, { recursive: true });

// A fixed Thursday night, after Isha.
const NOW = new Date(2026, 10, 26, 21, 40).getTime();
const SURAH = 39;
const VERSE = 71;
const FEELING = "Hopeful";
const NOTE = "Which gate will call me?";
const HIDE_WORDS = ".verse-words { display: none !important; }";

const LAYOUT = { viewport: { h: 844, w: 390 } };
const blocked = [];
const browser = await chromium.launch();

async function open() {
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
    (url) => url.host !== WEB_HOST,
    async (route) => {
      const req = route.request();
      blocked.push(`${req.method()} ${req.url()}`);
      const url = new URL(req.url());
      if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
        return route.abort();
      }
      if (url.pathname.startsWith("/api/auth/")) {
        return route.fulfill({
          body: JSON.stringify({
            error: "UNAUTHORIZED",
            message: "No session",
          }),
          contentType: "application/json",
          status: 401,
        });
      }
      return route.fulfill({
        body: "[]",
        contentType: "application/json",
        status: req.method() === "POST" ? 201 : 200,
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
    localStorage.setItem("mindfulverse.journal.v1", "[]");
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
  if (
    (await page.locator(".verse-words").count()) > 0 &&
    (await page.locator(".verse-words").first().isVisible())
  ) {
    throw new Error("word by word is visible");
  }
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  console.log("saved", name);
}

/** Viewport rect of the first match (CSS px), stored under `name`. */
async function measure(page, name, locator) {
  LAYOUT[name] = await locator.first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { h: r.height, w: r.width, x: r.left, y: r.top };
  });
  return LAYOUT[name];
}

/** Scroll so `locator` sits `offset` px below the top of the viewport. */
async function scrollTo(page, locator, offset) {
  await locator
    .first()
    .evaluate(
      (el, o) => window.scrollBy(0, el.getBoundingClientRect().top - o),
      offset
    );
  await page.waitForTimeout(400);
}

// ---- Tadabbur on 39:71, the verse at the top ----
{
  const { ctx, page } = await open();
  await page.goto(`${WEB}/tadabbur/${SURAH}?v=${VERSE}`);
  await settle(page, 2000);
  await page.addStyleTag({ content: HIDE_WORDS });
  await page.waitForTimeout(300);
  await measure(page, "verseArabic", page.locator("p.arabic"));
  await measure(page, "verseEnglish", page.locator("p.translation"));
  await shot(page, "g-verse");

  // Step 1 of the reflection: the feelings, then Hopeful, then the note.
  const prompt = page.locator(".tad-reflect .tad-prompt");
  await scrollTo(page, prompt, 150);
  await measure(page, "feelPrompt", prompt);
  const chip = page.locator(".ci-chip").filter({ hasText: FEELING });
  await measure(page, "feelChip", chip);
  await measure(page, "feelNote", page.locator("textarea.tad-input-short"));
  await shot(page, "g-feel");
  await chip.click();
  await page.waitForTimeout(400);
  await shot(page, "g-feel-on");
  await page.locator("textarea.tad-input-short").fill(NOTE);
  await page.waitForTimeout(400);
  await shot(page, "g-feel-typed");
  await ctx.close();
}

// ---- About this surah, on Az-Zumar ----
{
  const { ctx, page } = await open();
  await page.goto(`${WEB}/tadabbur/${SURAH}`);
  await settle(page, 2000);
  const about = page.locator(".tad-about");
  await measure(page, "about", about);
  await measure(page, "aboutName", about.locator(".tafsir p").first());
  await shot(page, "g-about");
  await ctx.close();
}

writeFileSync(join(OUT, "layout.json"), `${JSON.stringify(LAYOUT, null, 2)}\n`);
console.log("saved layout.json");
console.log(`requests kept off the network: ${blocked.length}`);
for (const line of new Set(blocked)) {
  console.log("", line);
}
await browser.close();
