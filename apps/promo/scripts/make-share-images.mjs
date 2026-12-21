// Draws the share page's images (apps/web/public/share): each flyer as a post
// (4:5) and tall for WhatsApp Status and Stories (9:16), its small preview,
// and the A4 noticeboard poster with a QR code. The poster is on white, so a
// masjid or student office can print it without using up its ink.
//
// Usage: node apps/promo/scripts/make-share-images.mjs [name,name]
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

import { qrPath } from "../../../packages/core/qr.ts";

const here = import.meta.dirname;
const { chromium } = createRequire(join(here, "../../web/"))("playwright");
const OUT = join(here, "../../web/public/share");
const ONLY = process.argv[2]?.split(",");
const INK = "#1b2559";
const SOFT = "#474d66";
const INDIGO = "#2a3a8c";
const GROUND = "#f4f5f8";
const BLUE = "#93a5e4";
const PALE = "#dbe2f8";
const GOLD = "#c08a2b";
const LINE = "#c9cedc";

const face = (family, file, weight = 400) => {
  const data = readFileSync(join(here, `../public/fonts/${file}.woff2`));
  return `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${data.toString("base64")})}`;
};
const FONTS = [
  face("Outfit", "outfit-regular"),
  face("Outfit", "outfit-medium", 500),
  face("Outfit", "outfit-semibold", 600),
  face("LiterataItalic", "literata-italic"),
].join("");

/** An eight-pointed star of radius `r` around x, y, as in the app. */
const starPath = (x, y, r) =>
  `M${Array.from({ length: 16 }, (_, k) => {
    const radius = k % 2 ? r * 0.7654 : r;
    const angle = (k * Math.PI) / 8;
    return `${(x + radius * Math.cos(angle)).toFixed(1)} ${(y + radius * Math.sin(angle)).toFixed(1)}`;
  }).join("L")}Z`;
// Blue is done, filled gold is now, a gold line is waiting, pale is to come.
const TONES = {
  done: [PALE, BLUE],
  late: ["none", GOLD],
  now: ["#fbeccb", GOLD],
  plain: ["none", BLUE],
  todo: ["none", LINE],
};
const text = (
  x,
  y,
  words,
  { anchor = "middle", color = INK, size = 34, weight = 500 } = {}
) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-weight="${weight}" font-size="${size}" fill="${color}">${words}</text>`;
const star = (x, y, r, tone, n) => {
  const [fill, line] = TONES[tone];
  const number =
    n === undefined
      ? ""
      : text(x, y + r * 0.17, n, {
          color: tone === "todo" ? SOFT : INK,
          size: r * 0.48,
          weight: 600,
        });
  return `<path d="${starPath(x, y, r)}" fill="${fill}" stroke="${line}" stroke-width="3"/>${number}`;
};
const bar = (x, y, width, height, fill) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="${fill}"/>`;
const line = (x1, x2, y) =>
  `<path d="M${x1} ${y}H${x2}" stroke="${LINE}" stroke-width="3"/>`;
const svg = (width, box, body) =>
  `<svg class="art" width="${width}" viewBox="0 0 ${box}" font-family="Outfit">${body}</svg>`;
const times = (length, item) =>
  Array.from({ length }, (_, i) => item(i)).join("");

const JUZ_TODAY = 11;
const JUZ_LATE = 8;
const juzTone = (i) => {
  if (i === JUZ_LATE) {
    return "late";
  }
  if (i === JUZ_TODAY) {
    return "now";
  }
  return i < JUZ_TODAY ? "done" : "todo";
};
const SOUND = [
  60, 110, 180, 120, 230, 160, 300, 200, 360, 250, 320, 180, 270, 150, 220, 120,
  180, 90, 130, 60,
];
const SOUND_NOW = 8;
const soundColor = (i) => {
  if (i === SOUND_NOW) {
    return GOLD;
  }
  return i < SOUND_NOW ? BLUE : PALE;
};
/** [word, middle, baseline, half its line] */
const FEELINGS = [
  ["Anxious", 120, 70, 84],
  ["Grateful", 440, 60, 92],
  ["Hopeful", 760, 86, 88],
  ["Lonely", 690, 250, 76],
  ["Overwhelmed", 170, 400, 140],
  ["Seeking guidance", 640, 410, 180],
];
/** Each verse's words as [x, width, shared]. */
const ALIKE = [
  [
    [0, 130],
    [150, 90],
    [260, 330, true],
    [610, 230],
  ],
  [
    [0, 210],
    [230, 330, true],
    [580, 110],
    [710, 130],
  ],
  [
    [0, 330, true],
    [350, 150],
    [520, 190],
  ],
];

const DRAWINGS = {
  alike: svg(
    860,
    "980 420",
    ALIKE.map(
      (words, i) =>
        words
          .map(([x, width, shared]) =>
            bar(130 + x, 52 + i * 140, width, 40, shared ? BLUE : "#e3e7f3")
          )
          .join("") + star(58, 72 + i * 140, 50, i === 0 ? "now" : "plain")
    ).join("")
  ),
  circle: svg(
    540,
    "600 580",
    times(8, (i) => {
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      return star(
        300 + 215 * Math.cos(angle),
        290 + 215 * Math.sin(angle),
        62,
        i < 5 ? "done" : "todo"
      );
    }) + star(300, 290, 96, "now", 18)
  ),
  deeper: svg(
    540,
    "600 566",
    [
      [270, "none"],
      [205, "#eef1fb"],
      [140, PALE],
    ]
      .map(
        ([r, fill]) =>
          `<path d="${starPath(300, 280, r)}" fill="${fill}" stroke="${BLUE}" stroke-width="3"/>`
      )
      .join("") + star(300, 280, 74, "now")
  ),
  feel: svg(
    860,
    "880 480",
    FEELINGS.map(
      ([word, x, y, half]) =>
        text(x, y, word, { color: SOFT, size: 42 }) +
        line(x - half, x + half, y + 22)
    ).join("") +
      star(370, 235, 92, "now") +
      text(370, 246, "Weary", { size: 42, weight: 600 })
  ),
  journal: svg(
    820,
    "860 530",
    [
      ["done", 560, 420],
      ["done", 620, 300],
      ["now", 500, 380],
    ]
      .map(([tone, first, second], i) => {
        const y = 80 + i * 180;
        return (
          star(75, y, 58, tone) +
          bar(180, y - 34, first, 18, BLUE) +
          bar(180, y + 8, second, 18, PALE) +
          (i < 2 ? line(0, 860, y + 90) : "")
        );
      })
      .join("")
  ),
  khatm: svg(
    740,
    "1080 850",
    times(30, (i) =>
      star(
        90 + (i % 6) * 180,
        84 + Math.floor(i / 6) * 168,
        82,
        juzTone(i),
        i + 1
      )
    )
  ),
  listen: svg(
    860,
    "900 400",
    SOUND.map((height, i) =>
      bar(20 + i * 45, 200 - height / 2, 20, height, soundColor(i))
    ).join("")
  ),
  week: svg(
    900,
    "980 290",
    `${star(86, 120, 84, "done")}${times(6, (i) => star(228 + i * 105, 120, 34, "done"))}${star(894, 120, 84, "now")}<path d="M864 121l20 20 38-44" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>${text(2, 262, "Today", { anchor: "start" })}${text(978, 262, "A week later", { anchor: "end" })}`
  ),
};

// [drawing, plain line, italic line, what it is]
const FLYERS = {
  "come-back-to-your-words": [
    "journal",
    "Come back",
    "to your words.",
    "Your reflections stay with their verses. Save them all as a PDF.",
  ],
  "finish-the-quran-this-ramadan": [
    "khatm",
    "Finish the Qur’an",
    "this Ramadan.",
    "30 days, a juz a day. Or 7 days, a manzil a day.",
  ],
  "go-deeper-verse-by-verse": [
    "deeper",
    "Go deeper,",
    "verse by verse.",
    "Read Ibn Kathir’s commentary, or a short explanation, on every verse.",
  ],
  "listen-to-the-quran": [
    "listen",
    "Listen to",
    "the Qur’an.",
    "Four reciters. Each Arabic word lights up in turn.",
  ],
  "read-a-surah-together": [
    "circle",
    "Read a surah",
    "together.",
    "Each of you in your own words. Start a circle and share the link.",
  ],
  "start-with-how-you-feel": [
    "feel",
    "Start with",
    "how you feel.",
    "Pick a feeling, and read a verse chosen for that moment.",
  ],
  "verses-worded-alike": [
    "alike",
    "Verses",
    "worded alike.",
    "Many verses are worded almost the same as another. See them together, with the shared words marked.",
  ],
  "write-it-then-live-it": [
    "week",
    "Write it.",
    "Then live it.",
    "Write what a verse says to you, and one thing you will do. A week later, we ask if you did it.",
  ],
};

const logo = readFileSync(join(OUT, "mindfulverse-logo.png"), "base64");
const LOGO = `<img class="logo" alt="" src="data:image/png;base64,${logo}">`;
const BUTTON = `<svg width="362" viewBox="0 0 430 104" font-family="Outfit"><path d="M76 0Q52 0 49 24Q44 38 0 52Q44 66 49 80Q52 104 76 104H354Q378 104 381 80Q386 66 430 52Q386 38 381 24Q378 0 354 0Z" fill="${INDIGO}"/>${text(215, 64, "mindfulverse.app", { color: "#fcfcfd", size: 36, weight: 600 })}</svg>`;

const flyer = ([drawing, plain, italic, about], tall) => `<style>${FONTS}
*{box-sizing:border-box;margin:0}
body{display:flex;flex-direction:column;width:1080px;height:${tall ? 1920 : 1350}px;padding:${tall ? "250px 90px 330px" : "84px"};font-family:Outfit;color:${SOFT};background:${GROUND}}
.logo{align-self:flex-start;height:72px;margin-left:-8px}
.middle{flex:1;display:flex;align-items:center;justify-content:center}
h1{font-size:96px;font-weight:600;letter-spacing:-.025em;line-height:1.08;color:${INK}}
h1 i{display:block;font-family:LiterataItalic;font-weight:400;color:${INDIGO}}
p{min-height:95px;margin:22px 0 40px;font-size:34px;line-height:1.4;text-wrap:balance}
.foot{display:flex;align-items:center;justify-content:space-between;font-size:28px}
</style>${LOGO}<div class="middle">${DRAWINGS[drawing]}</div><h1>${plain}<i>${italic}</i></h1><p>${about}</p><div class="foot">${BUTTON}Free. No ads.</div>`;

const qr = qrPath("https://mindfulverse.app");
const POINTS = [
  "Verse by verse, with Ibn Kathir’s commentary",
  "A private journal page for every surah",
  "Read together in circles, each in your own words",
];
const PITCH = 129;
const corner = times(12, (i) => {
  const column = i % 4;
  const row = Math.floor(i / 4);
  const x = (column + 0.5) * PITCH;
  const y = (row + 0.5) * PITCH;
  const opacity = Math.max(0, (column + 1) / 4 - row * 0.4 - 0.05);
  return `<path opacity="${opacity}" d="${starPath(x, y, 62)}${starPath(x, y, 37)}"/>`;
});
const poster = `<style>${FONTS}
@page{size:A4;margin:0}*{box-sizing:border-box;margin:0}
body{position:relative;display:flex;flex-direction:column;width:794px;height:1122px;padding:72px;overflow:hidden;font-family:Outfit;color:${SOFT};background:#fff;-webkit-print-color-adjust:exact}
.corner{position:absolute;top:-64px;right:-64px}
.logo{align-self:flex-start;height:60px;margin-left:-8px}
h1{margin-top:83px;font-size:110px;font-weight:600;letter-spacing:-.03em;line-height:1.06;color:${INK}}
h1 i{display:block;font-family:LiterataItalic;font-weight:400;color:${INDIGO}}
p{max-width:624px;margin-top:34px;font-size:28px;line-height:1.45}
ul{margin-top:26px;padding:0;list-style:none}
li{display:flex;align-items:center;gap:19px;margin-top:19px;font-size:23px;font-weight:500;color:${INK}}
.foot{display:flex;align-items:center;gap:38px;margin-top:auto}
.foot div{font-size:26px;line-height:1.5}.foot b{display:block;font-size:38px;font-weight:600;color:${INK}}
</style><svg class="corner" width="${4 * PITCH}" height="${3 * PITCH}" fill="none" stroke="#b9c4ea" stroke-width="1.7">${corner}</svg>${LOGO}<h1>Sit with<i>one surah.</i></h1><p>Ponder the Qur’an verse by verse. Write what it says to you, and come back to it.</p><ul>${POINTS.map((point) => `<li><svg width="30" height="30" viewBox="0 0 100 100">${star(50, 50, 47, "done")}</svg>${point}</li>`).join("")}</ul><div class="foot"><svg width="212" height="212" viewBox="0 0 ${qr.size} ${qr.size}" shape-rendering="crispEdges"><path d="${qr.path}" fill="${INK}"/></svg><div>Scan to begin<b>mindfulverse.app</b>Free. No ads.</div></div>`;

const browser = await chromium.launch({ channel: "chrome" });
async function draw(html, height, scale, file) {
  const page = await browser.newPage({
    deviceScaleFactor: scale,
    viewport: { height, width: html === poster ? 794 : 1080 },
  });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  const path = join(OUT, file);
  const png = await page.screenshot({ path });
  return { page, path, png };
}

/** A preview for the page, 640 px wide, shrunk and packed by Chrome. */
async function preview(page, png, name) {
  const data = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = Math.round((640 * img.height) / img.width);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.88).split(",")[1];
  }, png.toString("base64"));
  writeFileSync(join(OUT, `${name}-small.webp`), Buffer.from(data, "base64"));
}

for (const [name, words] of Object.entries(FLYERS)) {
  if (ONLY && !ONLY.includes(name)) {
    continue;
  }
  const post = await draw(flyer(words, false), 1350, 2, `${name}.png`);
  await preview(post.page, post.png, name);
  await draw(flyer(words, true), 1920, 1, `${name}-tall.png`);
}
if (!ONLY || ONLY.includes("poster")) {
  const { page, path, png } = await draw(poster, 1122, 2, "poster.png");
  await page.pdf({
    format: "A4",
    path: join(OUT, "mindfulverse-poster-a4.pdf"),
    printBackground: true,
  });
  await preview(page, png, "mindfulverse-poster-a4");
  rmSync(path);
}
await browser.close();
