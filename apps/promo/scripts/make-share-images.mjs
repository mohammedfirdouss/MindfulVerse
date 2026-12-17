// Draws the share page's images (apps/web/public/share): each flyer as a post
// (4:5) and tall for WhatsApp Status and Stories (9:16), its small preview,
// and the A4 noticeboard poster with a QR code. The poster is on white, so a
// masjid or student office can print it without using up its ink.
//
// Usage: node apps/promo/scripts/make-share-images.mjs [name,name]
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

import { MARK_RECTS, markBounds } from "../../../packages/core/brand.ts";
import { qrPath } from "../../../packages/core/qr.ts";

const here = import.meta.dirname;
const { chromium } = createRequire(join(here, "../../web/"))("playwright");
const OUT = join(here, "../../web/public/share");
const ONLY = process.argv[2]?.split(",");
const CREAM = "#faf6ea";
const LAVENDER = "#b5c2ef";
const INDIGO = "#2a3a8c";
const DEEP = "#1b2559";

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

const uri = (svg) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${svg}</svg>`)}")`;
const CLOTH = uri(
  `width="88" height="88"><g fill="none" stroke="${LAVENDER}" stroke-width="2.4" opacity=".1"><path d="M44 21L67 44L44 67L21 44Z"/><path d="M44 34L54 44L44 54L34 44Z" fill="${LAVENDER}" stroke="none"/><circle r="8"/><circle cx="88" r="8"/><circle cy="88" r="8"/><circle cx="88" cy="88" r="8"/><path d="M38 0H50M38 88H50M0 38V50M88 38V50" stroke-linecap="round"/></g>`
);
const BAND = uri(
  `width="60" height="30"><rect width="60" height="30" fill="${INDIGO}"/><g fill="none" stroke="${CREAM}" stroke-width="2"><path d="M15 7L23 15L15 23L7 15Z"/><circle cx="45" cy="15" r="5"/></g><circle cx="45" cy="15" r="1.6" fill="${CREAM}"/>`
);
const bounds = markBounds();
const mark = (ink, height) =>
  `<svg height="${height}" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}">${MARK_RECTS.map(
    ([x, y, w, h]) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${ink}"/>`
  ).join("")}</svg>`;

// ---- The drawings, each on an 888 x 420 ground ----

const diamond = (x, y, r, attrs) =>
  `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z" ${attrs}/>`;
const line = `fill="none" stroke="${LAVENDER}" stroke-width="2"`;
const solid = `fill="${CREAM}"`;
const bar = (x, y, w, lit) =>
  `<rect x="${x}" y="${y}" width="${w}" height="40" rx="4" fill="${lit ? CREAM : LAVENDER}" opacity="${lit ? 1 : 0.25}"/>`;
const chip = (x, y, text, lit) => {
  const w = text.length * 15 + 44;
  return `<rect x="${x}" y="${y}" width="${w}" height="60" rx="4" fill="${lit ? CREAM : "#141b42"}" stroke="${LAVENDER}" stroke-opacity="${lit ? 0 : 0.35}" stroke-width="2"/><text x="${x + w / 2}" y="${y + 39}" text-anchor="middle" font-size="27" font-weight="500" fill="${lit ? DEEP : "#d6d9ea"}">${text}</text>`;
};
const arch = (w, top) =>
  `<path d="M${444 - w} 420V${top + w}A${w} ${w} 0 0 1 ${444 + w} ${top + w}V420" ${line} opacity=".8"/>`;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const WAVE = [
  30, 62, 100, 58, 132, 84, 168, 110, 190, 142, 96, 150, 70, 118, 52, 86, 40,
];

const DRAWINGS = {
  arches: `${arch(214, 0)}${arch(140, 92)}${arch(68, 184)}${diamond(444, 312, 19, solid)}`,
  circles: `<circle cx="344" cy="210" r="180" ${line}/><circle cx="544" cy="210" r="180" ${line}/>${diamond(264, 210, 13, `fill="${LAVENDER}"`)}${diamond(624, 210, 13, `fill="${LAVENDER}"`)}${diamond(444, 210, 21, solid)}`,
  days: range(30)
    .map((i) =>
      diamond(
        42 + (i % 10) * 89,
        90 + Math.floor(i / 10) * 118,
        38,
        i < 4 ? solid : line
      )
    )
    .join(""),
  feelings:
    chip(0, 60, "Anxious") +
    chip(250, 20, "Grateful") +
    chip(560, 70, "Hopeful") +
    chip(120, 170, "Weary", true) +
    chip(400, 200, "Lonely") +
    chip(0, 310, "Overwhelmed") +
    chip(420, 330, "Seeking guidance"),
  page: `<rect x="214" y="2" width="460" height="416" rx="6" ${line}/>${[
    0, 1, 2,
  ]
    .map(
      (i) =>
        `<rect x="262" y="${62 + i * 46}" width="${[364, 330, 214][i]}" height="16" rx="3" ${solid}/>`
    )
    .join(
      ""
    )}<rect x="262" y="212" width="112" height="38" rx="4" fill="${INDIGO}"/><rect x="388" y="212" width="136" height="38" rx="4" fill="${INDIGO}"/><path d="M262 292H626" ${line} opacity=".4"/>${[0, 1].map((i) => `<rect x="${[322, 426][i]}" y="${322 + i * 38}" width="${[304, 200][i]}" height="14" rx="3" fill="${LAVENDER}" opacity=".45"/>`).join("")}`,
  wave: WAVE.map(
    (h, i) =>
      `<rect x="${8 + i * 52}" y="${210 - h}" width="30" height="${h * 2}" rx="4" fill="${i === 8 ? CREAM : LAVENDER}" opacity="${i === 8 ? 1 : i < 8 ? 0.55 : 0.22}"/>`
  ).join(""),
  week: `<path d="M40 200H850" ${line} opacity=".6"/>${diamond(40, 200, 38, solid)}${range(
    6
  )
    .map((i) =>
      diamond(
        153 + i * 113,
        200,
        13,
        `fill="#10163a" stroke="${LAVENDER}" stroke-width="2"`
      )
    )
    .join(
      ""
    )}${diamond(838, 200, 48, `fill="${INDIGO}" stroke="${LAVENDER}" stroke-width="2"`)}<path d="M823 201L834 212L854 189" fill="none" stroke="${CREAM}" stroke-width="5"/><text x="2" y="300" font-size="28" fill="#d6d9ea">Today</text><text x="886" y="300" text-anchor="end" font-size="28" fill="${CREAM}">A week later</text>`,
  words:
    bar(0, 60, 140) +
    bar(160, 60, 100) +
    bar(280, 60, 340, true) +
    bar(640, 60, 248) +
    bar(0, 170, 240) +
    bar(260, 170, 340, true) +
    bar(620, 170, 130) +
    bar(770, 170, 118) +
    bar(0, 280, 340, true) +
    bar(360, 280, 190) +
    bar(570, 280, 150),
};

const FLYERS = {
  "come-back-to-your-words": [
    "page",
    "Journal",
    "Come back",
    "to your words.",
    "Your reflections stay with their verses. Save them all as a PDF.",
  ],
  "finish-the-quran-this-ramadan": [
    "days",
    "Khatm plan",
    "Finish the Qur’an",
    "this Ramadan.",
    "30 days, a juz a day. Or 7 days, a manzil a day.",
  ],
  "go-deeper-verse-by-verse": [
    "arches",
    "Deeper look",
    "Go deeper,",
    "verse by verse.",
    "Read Ibn Kathir’s commentary, or a short explanation, on every verse.",
  ],
  "listen-to-the-quran": [
    "wave",
    "Listen",
    "Listen to",
    "the Qur’an.",
    "Four reciters. Each Arabic word lights up in turn.",
  ],
  "read-a-surah-together": [
    "circles",
    "Circles",
    "Read a surah",
    "together.",
    "Each of you in your own words. Start a circle and share the link.",
  ],
  "start-with-how-you-feel": [
    "feelings",
    "Check-in",
    "Start with",
    "how you feel<b>.</b>",
    "Pick a feeling, and read a verse chosen for that moment.",
  ],
  "verses-worded-alike": [
    "words",
    "Similar wording",
    "Verses",
    "worded alike.",
    "Many verses are worded almost the same as another. See them together, with the shared words marked.",
  ],
  "write-it-then-live-it": [
    "week",
    "The week-later question",
    "Write it.",
    "Then live it.",
    "Write what a verse says to you, and one thing you will do. A week later, we ask if you did it.",
  ],
};

const flyer = ([drawing, tag, plain, italic, sub], tall) => `<style>${FONTS}
*{box-sizing:border-box;margin:0}
body{position:relative;width:1080px;height:${tall ? 1920 : 1350}px;font-family:Outfit;color:${CREAM};background:linear-gradient(180deg,#10163a 0%,#10163a 55%,#0b0f2a 100%)}
.cloth{position:absolute;inset:0;background:${CLOTH};-webkit-mask-image:linear-gradient(180deg,#000 60%,transparent)}
.band{position:absolute;inset:0 0 auto;height:30px;background:${BAND}}
.in{position:absolute;inset:${tall ? "250px 96px 300px" : "100px 96px 104px"};display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:22px;font-size:30px;font-weight:500}
.art{margin:${tall ? "110px" : "56px"} 0 ${tall ? "110px" : "46px"}}
.tag{display:flex;align-items:center;gap:18px;font-size:28px;font-weight:500;color:${LAVENDER}}
.tag:before{content:"";width:11px;height:11px;margin-left:3px;background:${LAVENDER};transform:rotate(45deg)}
h1{margin-top:34px;font-size:${plain.length > 14 ? 106 : 126}px;font-weight:600;letter-spacing:-.035em;line-height:1.04}
h1 b{margin-left:.06em;font-weight:400}
h1 i{display:block;font-family:LiterataItalic;font-weight:400;font-size:1.05em;letter-spacing:-.02em;line-height:1.1;color:${LAVENDER}}
p{margin-top:30px;max-width:800px;font-size:${tall ? 36 : 32}px;line-height:1.42;color:#d6d9ea;text-wrap:pretty}
.foot{display:flex;align-items:center;justify-content:space-between;margin-top:auto;font-size:25px;color:${LAVENDER}}
.foot b{padding:17px 30px;border-radius:4px;background:${CREAM};font-size:27px;font-weight:600;color:${DEEP}}
</style><div class="cloth"></div><div class="band"></div><div class="in"><div class="brand">${mark(CREAM, 26)}MindfulVerse</div><svg class="art" width="888" height="420" viewBox="0 0 888 420" font-family="Outfit">${DRAWINGS[drawing]}</svg><div class="tag">${tag}</div><h1>${plain}<i>${italic}</i></h1><p>${sub}</p><div class="foot"><b>mindfulverse.app</b>Free. No ads.</div></div>`;

const qr = qrPath("https://mindfulverse.app");
const POINTS = [
  "Verse by verse, with Ibn Kathir’s commentary",
  "A private journal page for every surah",
  "Read together in circles, each in your own words",
];
const poster = `<style>${FONTS}
@page{size:A4;margin:0}*{box-sizing:border-box;margin:0}
body{position:relative;width:794px;height:1122px;overflow:hidden;font-family:Outfit;color:${DEEP};background:#fff;-webkit-print-color-adjust:exact}
.band{position:absolute;inset:0 0 auto;height:30px;background:${BAND}}.band.low{inset:auto 0 0}
.in{position:absolute;inset:96px 72px 88px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:20px;font-size:30px;font-weight:600}
h1{margin-top:92px;font-size:118px;font-weight:600;letter-spacing:-.035em;line-height:1.02}
h1 i{display:block;font-family:LiterataItalic;font-weight:400;font-size:1.05em;letter-spacing:-.02em;line-height:1.1;color:${INDIGO}}
p{margin-top:30px;font-size:27px;line-height:1.42;color:#474d66}
ul{margin-top:38px;padding:0;list-style:none}
li{display:flex;align-items:center;gap:18px;margin-top:16px;font-size:24px;font-weight:500}
li:before{content:"";width:11px;height:11px;background:${INDIGO};transform:rotate(45deg)}
.foot{display:flex;align-items:center;gap:36px;margin-top:auto}
.foot div{font-size:27px;line-height:1.5}.foot b{display:block;font-size:38px;font-weight:600;line-height:1.25}
</style><div class="band"></div><div class="band low"></div><div class="in"><div class="brand">${mark(DEEP, 32)}MindfulVerse</div><h1>Sit with<i>one surah.</i></h1><p>Ponder the Qur’an verse by verse. Write what it says to you, and come back to it.</p><ul>${POINTS.map((t) => `<li>${t}</li>`).join("")}</ul><div class="foot"><svg width="220" height="220" viewBox="0 0 ${qr.size} ${qr.size}" shape-rendering="crispEdges"><path d="${qr.path}" fill="${DEEP}"/></svg><div>Scan to begin<b>mindfulverse.app</b>Free. No ads.</div></div></div>`;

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

for (const [name, text] of Object.entries(FLYERS)) {
  if (ONLY && !ONLY.includes(name)) {
    continue;
  }
  const post = await draw(flyer(text, false), 1350, 2, `${name}.png`);
  await preview(post.page, post.png, name);
  await draw(flyer(text, true), 1920, 1, `${name}-tall.png`);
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
