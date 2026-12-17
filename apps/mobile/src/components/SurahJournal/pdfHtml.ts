import { markSvg } from "@mindfulverse/core/brand";
import {
  exportHeading,
  exportView,
  formatDay,
  hasTranslations,
} from "@mindfulverse/core/journalExport";
import type { ExportInput, ExportItem } from "@mindfulverse/core/journalExport";
import { TRANSLATION_CREDIT } from "@mindfulverse/core/translation";

// The surah journal as print HTML for expo-print: the web PDF's layout
// (apps/web/src/lib/journalPdf.ts) in CSS. Print is always on white, in the
// light palette from src/theme.ts, copied so this stays free of react-native.
const C = {
  cotton: "#f4f5f8",
  indigo: "#2a3a8c",
  indigoDeep: "#1b2559",
  indigoWash: "#e3e7f4",
  ink: "#161a2e",
  inkFaint: "#60667f",
  inkSoft: "#474d66",
  line: "#e0e3eb",
} as const;

export const A4_WIDTH = 595;
export const A4_HEIGHT = 842;

export interface PdfFont {
  family: string;
  weight: number;
  base64: string;
}

/** The app's faces embedded in the page, so print never depends on a network. */
export function fontFaceCss(faces: PdfFont[]): string {
  return faces
    .map(
      (f) =>
        `@font-face{font-family:"${f.family}";font-weight:${f.weight};src:url(data:font/ttf;base64,${f.base64}) format("truetype");}`
    )
    .join("");
}

const ESCAPES: Record<string, string> = {
  '"': "&quot;",
  "&": "&amp;",
  "'": "&#39;",
  "<": "&lt;",
  ">": "&gt;",
};
const ESCAPE_RE = /[&<>"']/gu;

export function escapeHtml(text: string): string {
  return text.replaceAll(ESCAPE_RE, (ch) => ESCAPES[ch] ?? ch);
}

const BAND_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="36pt"><defs><pattern id="b" patternUnits="userSpaceOnUse" width="32" height="48"><rect width="32" height="48" fill="${C.indigo}"/><g fill="none" stroke="${C.cotton}" stroke-width="1.3"><path d="M8 6 L15 13 L8 20 L1 13 Z"/><path d="M24 28 L31 35 L24 42 L17 35 Z"/></g><g fill="${C.cotton}"><circle cx="24" cy="13" r="1.9"/><circle cx="8" cy="35" r="1.9"/></g></pattern></defs><rect width="100%" height="100%" fill="url(#b)"/></svg>`;

function styles(fontCss: string): string {
  return `${fontCss}
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:"Outfit",system-ui,sans-serif;color:${C.ink}}
.band{position:absolute;top:0;left:0;right:0;height:36pt;line-height:0;overflow:hidden}
.foot{position:fixed;bottom:24pt;left:56pt;right:56pt;display:flex;justify-content:space-between;font-size:8.5pt;color:${C.inkFaint}}
table.frame{width:100%;border-collapse:collapse}
thead td{height:60pt}
tfoot td{height:64pt}
td.page{padding:0 56pt}
.brand{display:flex;align-items:center;gap:9pt;margin-bottom:34pt}
.brand span{font-weight:600;font-size:12pt;color:${C.indigo}}
h1{font-weight:600;font-size:28pt;line-height:34pt;color:${C.indigoDeep};margin:0 0 4pt}
.span{font-size:11.5pt;line-height:16pt;color:${C.inkSoft};margin:0}
section{margin-top:28pt}
h2{font-weight:600;font-size:17pt;line-height:22pt;color:${C.indigo};margin:0 0 14pt;break-after:avoid}
.item{break-inside:avoid}
.item:not(:last-child){border-bottom:0.75pt solid ${C.line};margin-bottom:18pt;padding-bottom:18pt}
.item>*+*{margin-top:10pt}
.date{font-size:9.5pt;line-height:14pt;margin:0 0 -6pt;color:${C.inkFaint};break-after:avoid}
.verse{border-left:2.5pt solid ${C.indigoWash};padding-left:13.5pt}
.arabic{font-family:"Uthmanic Hafs","Noto Naskh Arabic",serif;direction:rtl;text-align:right;font-size:19pt;line-height:34pt;color:${C.indigoDeep};margin:0}
.translation{font-family:"Literata",Georgia,serif;font-size:11pt;line-height:16.5pt;color:${C.inkSoft};margin:0}
.ref{font-size:9pt;line-height:15pt;color:${C.inkFaint};margin:0}
.prompt{font-size:9.5pt;line-height:14pt;color:${C.inkFaint};margin:0 0 2pt;break-after:avoid}
.label{font-weight:600;font-size:9.5pt;line-height:14pt;color:${C.indigo};margin:0;break-after:avoid}
.body{font-family:"Literata",Georgia,serif;font-size:13pt;line-height:20pt;color:${C.ink};margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.body+.label,.body+.body{margin-top:8pt}
.tags{display:flex;flex-wrap:wrap;gap:6pt;margin-top:8pt}
.tags span{font-size:9.5pt;line-height:12pt;padding:3pt 8pt;border-radius:4pt;color:${C.indigo};background:${C.indigoWash}}
`;
}

function itemHtml(item: ExportItem, dated: boolean): string {
  const { feelings, prompt, verse, verseFirst, words } = exportView(item);
  const own = [
    prompt && `<p class="prompt">${escapeHtml(prompt)}</p>`,
    ...words.flatMap(({ label, text }) => [
      label && `<p class="label">${escapeHtml(label)}</p>`,
      `<p class="body">${escapeHtml(text)}</p>`,
    ]),
    feelings.length > 0 &&
      `<div class="tags">${feelings.map((f) => `<span>${escapeHtml(f)}</span>`).join("")}</div>`,
  ]
    .filter(Boolean)
    .join("");
  const quoted = verse
    ? [
        '<div class="verse">',
        verse.arabic &&
          `<p class="arabic" lang="ar">${escapeHtml(verse.arabic)}</p>`,
        verse.translation &&
          `<p class="translation">${escapeHtml(verse.translation)}</p>`,
        `<p class="ref">${escapeHtml(verse.label)}</p></div>`,
      ]
        .filter(Boolean)
        .join("")
    : "";
  const reflection = own && `<div>${own}</div>`;
  const date = dated
    ? `<p class="date">${escapeHtml(formatDay(item.entry.createdAt))}</p>`
    : "";
  const body = verseFirst ? quoted + reflection : reflection + quoted;
  return `<div class="item">${date}${body}</div>`;
}

/** The surah journal as a printable document: same order as the page, same
 *  look as the web PDF. Every user and verse string is escaped. */
export function buildSurahJournalHtml(
  input: ExportInput & { title: string },
  fontCss = ""
): string {
  const heading = exportHeading(input);
  const parts: string[] = [
    `<div class="brand">${markSvg({ ground: C.indigo, ink: C.cotton, pad: 0.18, size: 32 })}<span>MindfulVerse</span></div>`,
    `<h1>${escapeHtml(heading.title)}</h1>`,
    `<p class="span">${escapeHtml(heading.subtitle)}</p>`,
  ];
  for (const section of input.sections) {
    const items = section.items.map((i) => itemHtml(i, heading.itemDates));
    parts.push(
      `<section><h2>${escapeHtml(section.title)}</h2>${items.join("")}</section>`
    );
  }
  const credit = hasTranslations(input)
    ? `<span>${escapeHtml(TRANSLATION_CREDIT)}</span>`
    : "";

  // thead/tfoot repeat on every printed page, keeping each page's text clear
  // of the edges and the fixed footer.
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(`MindfulVerse | ${input.title}`)}</title><style>${styles(fontCss)}</style></head><body><div class="band">${BAND_SVG}</div><div class="foot"><span>mindfulverse.app</span>${credit}</div><table class="frame"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td class="page">${parts.join("")}</td></tr></tbody></table></body></html>`;
}
