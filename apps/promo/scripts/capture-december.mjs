// Records the live site for the December what's new video: Listen on
// Al-Mulk, Deeper look on 67:1 (others' reflections and similar wording)
// and the 7-day Khatm plan. Each take is a Chrome screencast turned into a
// 30 fps clip, with the taps logged for the video to draw.
//
// Chrome runs with --mute-audio, so the recitation is never heard. The
// reflections function is answered here with invented posts and names, and
// the word-by-word section is hidden, so neither appears in the video.
//
// Usage: node scripts/capture-december.mjs [site] [take,take]
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(import.meta.dirname, "../../web/"));
const { chromium } = require("playwright");

const SITE = process.argv[2] ?? "https://mindfulverse.app";
const OUT = join(import.meta.dirname, "../public/screens/december");
const FPS = 30;
const ONLY = process.argv[3]?.split(",");
const wanted = (name) => !ONLY || ONLY.includes(name);
mkdirSync(OUT, { recursive: true });

const REFLECTIONS = [
  {
    author: "Yusra B.",
    body: "When something feels out of my hands, this verse reminds me it was never in my hands. It is in His. That is a relief, not a loss.",
  },
  {
    author: "Ibrahim K.",
    body: "I read Al-Mulk before I sleep. Whatever I could not finish today, He has power over everything. So I can rest.",
  },
  {
    author: "Maryam O.",
    body: "Blessed is He. I start the day with these words now, and the small things look different.",
  },
].map((r, i) => ({
  ...r,
  createdAt: "2026-11-01T08:00:00.000Z",
  id: String(1_000_001 + i),
  url: `https://quranreflect.com/posts/${1_000_001 + i}`,
  verified: false,
}));

const browser = await chromium.launch({
  args: ["--mute-audio"],
  channel: "chrome",
});
const ctx = await browser.newContext({
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
  serviceWorkers: "block",
  viewport: { height: 844, width: 390 },
});
await ctx.route(
  (url) => url.hostname.includes("reflections"),
  (route) =>
    route.fulfill({
      body: JSON.stringify({ reflections: REFLECTIONS }),
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
    })
);
await ctx.addInitScript(() => {
  if (sessionStorage.getItem("__seeded")) {
    return;
  }
  sessionStorage.setItem("__seeded", "1");
  localStorage.clear();
  localStorage.setItem("mindfulverse.installDismissed.v1", "1");
  localStorage.setItem("mindfulverse.theme.v1", "light");
  localStorage.setItem("mindfulverse.reciter.v1", "sudais");
});
await ctx.addInitScript(() => {
  const style = () => {
    const s = document.createElement("style");
    s.textContent = ".verse-words{display:none!important}";
    document.head.append(s);
  };
  if (document.head) {
    style();
  } else {
    document.addEventListener("DOMContentLoaded", style);
  }
});
const page = await ctx.newPage();
page.on("pageerror", (e) => console.warn("  page error:", e.message));
const cdp = await ctx.newCDPSession(page);

const wait = (ms) => page.waitForTimeout(ms);

/** Records `act` as public/screens/december/<name>.mp4, and its taps and
 *  marks (seconds from the clip's start) in <name>.json. */
async function take(name, act) {
  if (!wanted(name)) {
    return;
  }
  const dir = join(OUT, `${name}-frames`);
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir);
  const frames = [];
  const onFrame = ({ data, metadata, sessionId }) => {
    const file = join(dir, `${String(frames.length).padStart(5, "0")}.jpg`);
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, t: metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  };
  cdp.on("Page.screencastFrame", onFrame);
  await cdp.send("Page.startScreencast", {
    everyNthFrame: 1,
    format: "jpeg",
    maxHeight: 1688,
    maxWidth: 780,
    quality: 92,
  });
  const start = Date.now() / 1000;
  const marks = { taps: [] };
  const now = () => Date.now() / 1000 - start;
  const tap = async (locator) => {
    await locator.scrollIntoViewIfNeeded();
    await wait(300);
    const box = await locator.boundingBox();
    marks.taps.push({
      t: now(),
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    });
    await locator.click({ force: true });
  };
  await act({ mark: (k) => (marks[k] = now()), tap });
  await wait(400);
  await cdp.send("Page.stopScreencast");
  cdp.off("Page.screencastFrame", onFrame);
  // Hold each frame until the next one came, at a steady 30 fps.
  const t0 = frames[0].t;
  const end = Date.now() / 1000;
  const list = frames
    .map((f, i) => {
      const next = frames[i + 1]?.t ?? frames[i].t + (end - start - (f.t - t0));
      return `file '${f.file}'\nduration ${Math.max(next - f.t, 0.001).toFixed(4)}`;
    })
    .join("\n");
  writeFileSync(
    join(dir, "list.txt"),
    `${list}\nfile '${frames.at(-1).file}'\n`
  );
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    join(dir, "list.txt"),
    "-vf",
    `fps=${FPS},scale=780:1688:flags=lanczos,format=yuv420p`,
    "-c:v",
    "libx264",
    "-crf",
    "16",
    "-an",
    join(OUT, `${name}.mp4`),
  ]);
  // Frames came from when the screencast started, a little before `start`.
  marks.offset = start - t0;
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify(marks, null, 2));
  rmSync(dir, { force: true, recursive: true });
  console.log("saved", name, frames.length, "frames");
}

async function openReader() {
  await page.goto(`${SITE}/read/67`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await wait(1500);
}

// ---- Listen: the words light in turn and the page follows ----
await openReader();
await take("listen", async ({ mark, tap }) => {
  await wait(1200);
  await tap(page.getByRole("button", { name: /Listen to the recitation/u }));
  mark("listen");
  await wait(24_000);
  for (const id of ["shuraym", "husary", "minshawi"]) {
    const select = page.locator(".listen-bar select");
    mark(id);
    await select.selectOption(id);
    await wait(4500);
  }
});
await page
  .getByRole("button", { name: "Stop recitation" })
  .click()
  .catch(() => {});

// ---- Deeper look: others' reflections ----
async function openDeeper() {
  await openReader();
  await page
    .locator("article.verse")
    .first()
    .getByRole("button", { name: "Deeper look" })
    .click();
  await wait(1200);
}
const sheetTo = (selector) =>
  page.evaluate((sel) => {
    const body = document.querySelector(".sheet-body");
    const el = document.querySelector(sel);
    const top =
      el.getBoundingClientRect().top - body.getBoundingClientRect().top;
    body.scrollBy({ behavior: "smooth", top: top - 16 });
  }, selector);

await openDeeper();
await take("reflections", async ({ mark, tap }) => {
  await wait(1000);
  await sheetTo(".reflections");
  await wait(1600);
  mark("open");
  await tap(page.getByRole("button", { name: "See what others reflected" }));
  await wait(1500);
  await page.evaluate(() =>
    document
      .querySelector(".sheet-body")
      .scrollBy({ behavior: "smooth", top: 260 })
  );
  await wait(5000);
});

// ---- Deeper look: similar wording ----
await openDeeper();
await take("similar", async ({ mark }) => {
  await wait(1000);
  mark("scroll");
  await page.evaluate(() => {
    const body = document.querySelector(".sheet-body");
    const heading = [...body.querySelectorAll("h3")].find((h) =>
      h.textContent.includes("Similar wording")
    );
    body.scrollTo({
      behavior: "smooth",
      top: heading.parentElement.offsetTop - 24,
    });
  });
  await wait(3000);
  await page.evaluate(() =>
    document
      .querySelector(".sheet-body")
      .scrollBy({ behavior: "smooth", top: 320 })
  );
  await wait(4000);
});

// ---- The 7-day Khatm plan, starting on the first of Ramadan ----
await page.goto(`${SITE}/khatm`);
await page.waitForLoadState("networkidle").catch(() => {});
await wait(1500);
await take("khatm", async ({ mark, tap }) => {
  await wait(1200);
  await tap(page.getByRole("radio", { name: "7 days" }));
  mark("week");
  await wait(1800);
  await tap(page.getByRole("radio", { name: "Another day" }));
  await wait(800);
  const date = page.getByLabel("First day", { exact: true }).last();
  await date.fill("2027-02-08");
  mark("ramadan");
  await page.evaluate(() =>
    document
      .querySelector(".khatm-hijri")
      ?.scrollIntoView({ behavior: "smooth", block: "center" })
  );
  await wait(3500);
  await tap(page.getByRole("button", { name: "Start a Khatm plan" }));
  mark("started");
  await wait(800);
  await page.evaluate(() => window.scrollTo({ behavior: "smooth", top: 0 }));
  await wait(3500);
});

await browser.close();
