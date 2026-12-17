import { MARK_RECTS, markBounds } from "@mindfulverse/core/brand";
import {
  exportHeading,
  exportView,
  formatDay,
  hasTranslations,
} from "@mindfulverse/core/journalExport";
import type { ExportInput, ExportItem } from "@mindfulverse/core/journalExport";
import { TRANSLATION_CREDIT } from "@mindfulverse/core/translation";
import fontkit from "@pdf-lib/fontkit";
// The designed journal PDF: the app's indigo identity on white paper, its mark and
// its Outfit and Literata type. Imported lazily by the Journal page, so pdf-lib never
// weighs on app start.
import { PDFDocument, rgb } from "pdf-lib";
import type { PDFFont, PDFPage } from "pdf-lib";

const hex = (h: string) =>
  rgb(
    Number.parseInt(h.slice(1, 3), 16) / 255,
    Number.parseInt(h.slice(3, 5), 16) / 255,
    Number.parseInt(h.slice(5, 7), 16) / 255
  );
const C = {
  // The app's light palette (apps/web/src/index.css :root). Keep in step.
  cotton: hex("#f4f5f8"),
  indigo: hex("#2a3a8c"),
  indigoDeep: hex("#1b2559"),
  indigoWash: hex("#e3e7f4"),
  ink: hex("#161a2e"),
  inkSoft: hex("#474d66"),
  inkFaint: hex("#666c85"),
  line: hex("#e0e3eb"),
};

const PAGE_W = 595.28; // A4
const PAGE_H = 841.89;
const MARGIN_X = 56;
const BAND_H = 36; // the adire band, on the first page only
const TOP = PAGE_H - 60;
const BOTTOM = 64; // above the footer
const TEXT_W = PAGE_W - MARGIN_X * 2;

/** Break text into lines that fit `width`, keeping the writer's own newlines. */
function wrap(
  text: string,
  font: PDFFont,
  size: number,
  width: number
): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\r?\n/u)) {
    if (para.trim() === "") {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of para.split(/\s+/u).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) {
        line = next;
        continue;
      }
      if (line) {
        lines.push(line);
      }
      // A single word wider than the column: hard-break it.
      let rest = word;
      while (font.widthOfTextAtSize(rest, size) > width) {
        let cut = rest.length - 1;
        while (
          cut > 1 &&
          font.widthOfTextAtSize(rest.slice(0, cut), size) > width
        ) {
          cut--;
        }
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line);
  }
  return lines;
}

/** The adire band: indigo cloth with resist-dyed diamonds and dots. */
function drawBand(page: PDFPage) {
  const bottom = PAGE_H - BAND_H;
  page.drawRectangle({
    color: C.indigo,
    height: BAND_H,
    width: PAGE_W,
    x: 0,
    y: bottom,
  });
  for (const [row, cy] of [bottom + 10, bottom + 26].entries()) {
    for (let x = row === 0 ? 10 : 22; x < PAGE_W + 12; x += 24) {
      page.drawSvgPath(
        `M ${x} ${-cy + 5} L ${x + 5} ${-cy} L ${x} ${-cy - 5} L ${x - 5} ${-cy} Z`,
        { borderColor: C.cotton, borderWidth: 1 }
      );
      page.drawCircle({ color: C.cotton, size: 1.4, x: x - 12, y: cy });
    }
  }
}

/** The app mark (packages/core/brand.ts): تدبر in square Kufic, cotton on an
 *  indigo tile, the same construction as the favicon and app icon. */
function drawMark(page: PDFPage, x: number, y: number, size: number) {
  page.drawRectangle({ color: C.indigo, height: size, width: size, x, y });
  const b = markBounds();
  const span = Math.max(b.width, b.height);
  const unit = (size * (1 - 2 * 0.18)) / span; // grid unit in points, 18% padding
  const ox = x + (size - b.width * unit) / 2;
  const top = y + size - (size - b.height * unit) / 2;
  for (const [gx, gy, w, h] of MARK_RECTS) {
    // Grid y runs down; PDF y runs up.
    page.drawRectangle({
      color: C.cotton,
      height: h * unit,
      width: w * unit,
      x: ox + (gx - b.minX) * unit,
      y: top - (gy - b.minY + h) * unit,
    });
  }
}

// PDF text can't shape Arabic (joining, marks, right-to-left) or draw colour
// emoji, but the browser's canvas can — with the app's own mushaf font. Such
// lines are rendered crisply at 3x and placed as images.
const RASTER = 3;
const ARABIC_STACK = `"Uthmanic Hafs", "Scheherazade New", "Noto Naskh Arabic", serif`;
// Mixed-script lines are reflections and translations, so they are set in
// Literata, the app's reading face, from the same static file as the vector text.
const LATIN_FACE = "MindfulVerse PDF Text";
const MIXED_STACK = `"${LATIN_FACE}", ${ARABIC_STACK}, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"`;

let latinFace: Promise<void> | null = null;
function loadLatinFace(): Promise<void> {
  latinFace ??= new FontFace(LATIN_FACE, "url(/fonts/pdf/literata-regular.ttf)")
    .load()
    .then((f) => {
      document.fonts.add(f);
    })
    .catch(() => {});
  return latinFace;
}

/** A word's letters, keeping joined emoji and accents whole where it can. */
const lettersOf = (word: string): string[] =>
  "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter().segment(word), (s) => s.segment)
    : [...word];

interface RasterLine {
  png: Uint8Array;
  width: number; // points
}

async function rasterLines(
  str: string,
  opts: {
    family: string;
    size: number;
    leading: number;
    width: number;
    color: string;
    rtl: boolean;
  }
): Promise<RasterLine[]> {
  const fontSpec = `${opts.size}px ${opts.family}`;
  await loadLatinFace();
  await document.fonts.load(fontSpec, str).catch(() => []);
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) {
    throw new Error("2D canvas is not available");
  }
  measure.font = fontSpec;
  measure.direction = opts.rtl ? "rtl" : "ltr";

  const lines: string[] = [];
  for (const para of str.split(/\r?\n/u)) {
    let line = "";
    for (const word of para.split(/\s+/u).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (measure.measureText(next).width <= opts.width) {
        line = next;
        continue;
      }
      if (line) {
        lines.push(line);
      }
      // A single word wider than the column (a link, or Chinese): hard-break it.
      line = "";
      for (const letter of lettersOf(word)) {
        if (line && measure.measureText(line + letter).width > opts.width) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    }
    lines.push(line);
  }

  const out: RasterLine[] = [];
  for (const line of lines) {
    const w =
      Math.ceil(Math.min(opts.width, measure.measureText(line).width + 2)) || 1;
    const canvas = document.createElement("canvas");
    canvas.width = w * RASTER;
    canvas.height = Math.ceil(opts.leading * RASTER);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2D canvas is not available");
    }
    ctx.scale(RASTER, RASTER);
    // An opaque ground: glyphs on a transparent canvas get stem-darkened
    // and print noticeably heavier than the vector text around them.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, opts.leading);
    ctx.font = fontSpec;
    ctx.fillStyle = opts.color;
    ctx.direction = opts.rtl ? "rtl" : "ltr";
    ctx.textAlign = opts.rtl ? "right" : "left";
    ctx.textBaseline = "middle";
    ctx.fillText(line, opts.rtl ? w - 1 : 1, opts.leading / 2);
    const blob = await new Promise<Blob | null>((r) =>
      canvas.toBlob(r, "image/png")
    );
    if (!blob) {
      continue;
    }
    out.push({ png: new Uint8Array(await blob.arrayBuffer()), width: w });
  }
  return out;
}

// The rest of the PDF is in English, and its font has no Arabic or Cyrillic.
const PDF_LOCALE = "en-GB";

/** One line of the page: its height, and how to draw it from its baseline. */
interface Line {
  height: number;
  draw: (page: PDFPage, y: number) => void;
}

const gap = (height: number): Line => ({ draw: () => {}, height });

export async function buildJournalPdf(input: ExportInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`MindfulVerse | ${input.title ?? "Your reflections"}`);
  doc.setCreator("MindfulVerse");
  doc.setProducer("MindfulVerse");

  // The app's own faces as static TrueType (PDF viewers need TrueType, not
  // WOFF2): Outfit for labels and headings, Literata for reading text.
  const [regularBytes, semiboldBytes, textBytes] = await Promise.all(
    [
      "/fonts/pdf/outfit-regular.ttf",
      "/fonts/pdf/outfit-semibold.ttf",
      "/fonts/pdf/literata-regular.ttf",
    ].map((u) =>
      fetch(u).then((r) => {
        if (!r.ok) {
          throw new Error(`font ${u}`);
        }
        return r.arrayBuffer();
      })
    )
  );
  const font = await doc.embedFont(regularBytes, { subset: true });
  const bold = await doc.embedFont(semiboldBytes, { subset: true });
  const reading = await doc.embedFont(textBytes, { subset: true });

  const drawable = new Map<PDFFont, Set<number>>();
  const settable = (s: string, face: PDFFont) => {
    let set = drawable.get(face);
    if (!set) {
      drawable.set(face, (set = new Set(face.getCharacterSet())));
    }
    return [...s].every(
      (ch) => /\s/u.test(ch) || set.has(ch.codePointAt(0) ?? -1)
    );
  };

  const INSET = 16;
  const ARABIC_LEADING = 34;

  type Color = ReturnType<typeof rgb>;
  interface TextOpts {
    size: number;
    color: Color;
    leading: number;
    face?: PDFFont;
    quoted?: boolean; // indented, with the verse's pale rule
  }

  function ruled(line: Line, quoted?: boolean): Line {
    if (!quoted) {
      return line;
    }
    return {
      draw: (page, y) => {
        page.drawRectangle({
          color: C.indigoWash,
          height: line.height,
          width: 2.5,
          x: MARGIN_X,
          y: y - 3,
        });
        line.draw(page, y);
      },
      height: line.height,
    };
  }

  async function imageLine(
    raster: RasterLine,
    leading: number,
    x: number
  ): Promise<Line> {
    const img = await doc.embedPng(raster.png);
    return {
      // Canvas lines are centred on their leading; nudge to sit like text does.
      draw: (page, y) =>
        page.drawImage(img, {
          height: leading,
          width: raster.width,
          x,
          y: y - leading * 0.28,
        }),
      height: leading,
    };
  }

  async function textLines(str: string, opts: TextOpts): Promise<Line[]> {
    const x = opts.quoted ? MARGIN_X + INSET : MARGIN_X;
    const width = opts.quoted ? TEXT_W - INSET : TEXT_W;
    const face = opts.face ?? font;

    if (settable(str, face)) {
      return wrap(str, face, opts.size, width).map((line) =>
        ruled(
          {
            draw: (page, y) => {
              if (line) {
                page.drawText(line, {
                  color: opts.color,
                  font: face,
                  size: opts.size,
                  x,
                  y,
                });
              }
            },
            height: opts.leading,
          },
          opts.quoted
        )
      );
    }
    // Mixed script (Arabic, emoji…): let the browser set it.
    const c = opts.color;
    const css = `rgb(${Math.round(c.red * 255)}, ${Math.round(c.green * 255)}, ${Math.round(c.blue * 255)})`;
    const rasters = await rasterLines(str, {
      color: css,
      family: MIXED_STACK,
      leading: opts.leading,
      rtl: false,
      size: opts.size,
      width,
    });
    const lines = await Promise.all(
      rasters.map((r) => imageLine(r, opts.leading, x))
    );
    return lines.map((line) => ruled(line, opts.quoted));
  }

  /** Feelings as small tags, wrapping like words. */
  function tagLines(feelings: string[]): Line[] {
    const size = 9.5;
    const height = 18;
    const rows: { label: string; x: number; width: number }[][] = [];
    let x = Infinity;
    for (const label of feelings) {
      const width = font.widthOfTextAtSize(label, size) + 16;
      if (x + width > PAGE_W - MARGIN_X) {
        rows.push([]);
        x = MARGIN_X;
      }
      rows.at(-1)?.push({ label, width, x });
      x += width + 6;
    }
    return rows.map((row) => ({
      draw: (page, y) => {
        for (const tag of row) {
          const w = tag.width;
          page.drawSvgPath(
            `M 4 0 H ${w - 4} Q ${w} 0 ${w} 4 V ${height - 4} Q ${w} ${height} ${w - 4} ${height} H 4 Q 0 ${height} 0 ${height - 4} V 4 Q 0 0 4 0 Z`,
            { color: C.indigoWash, x: tag.x, y: y + height }
          );
          page.drawText(tag.label, {
            color: C.indigo,
            font,
            size,
            x: tag.x + 8,
            y: y + 5.5,
          });
        }
      },
      height: height + 6,
    }));
  }

  /** The reflection and its verse, in the order they are shown. */
  async function itemParts(
    item: ExportItem,
    dated: boolean
  ): Promise<[Line[], Line[]]> {
    const { feelings, prompt, verse, verseFirst, words } = exportView(item);

    const own: Line[] = [];
    if (prompt) {
      own.push(
        ...(await textLines(prompt, {
          color: C.inkFaint,
          leading: 14,
          size: 9.5,
        })),
        gap(2)
      );
    }
    for (const [i, { label, text }] of words.entries()) {
      if (i > 0) {
        own.push(gap(8));
      }
      if (label) {
        own.push(
          ...(await textLines(label, {
            color: C.indigo,
            face: bold,
            leading: 14,
            size: 9.5,
          }))
        );
      }
      // The reflection is the point of the page, so it gets the largest type.
      own.push(
        ...(await textLines(text, {
          color: C.ink,
          face: reading,
          leading: 20,
          size: 13,
        }))
      );
    }
    if (feelings.length > 0) {
      own.push(gap(words.length > 0 ? 8 : 2), ...tagLines(feelings));
    }

    const quoted: Line[] = [];
    if (verse?.arabic) {
      const rasters = await rasterLines(verse.arabic, {
        color: "#1b2559", // --indigo-deep, as .arabic is in the app
        family: ARABIC_STACK,
        leading: ARABIC_LEADING,
        rtl: true,
        size: 19,
        width: TEXT_W - INSET,
      });
      for (const r of rasters) {
        const left = PAGE_W - MARGIN_X - r.width;
        quoted.push(ruled(await imageLine(r, ARABIC_LEADING, left), true));
      }
    }
    if (verse?.translation) {
      quoted.push(
        ...(await textLines(verse.translation, {
          color: C.inkSoft,
          face: reading,
          leading: 16.5,
          quoted: true,
          size: 11,
        }))
      );
    }
    if (verse) {
      quoted.push(
        ...(await textLines(verse.label, {
          color: C.inkFaint,
          leading: 15,
          quoted: true,
          size: 9,
        }))
      );
    }

    const date = dated
      ? [
          ...(await textLines(formatDay(item.entry.createdAt, PDF_LOCALE), {
            color: C.inkFaint,
            leading: 14,
            size: 9.5,
          })),
          gap(4),
        ]
      : [];
    const [first, second] = verseFirst ? [quoted, own] : [own, quoted];
    const between = first.length > 0 && second.length > 0 ? [gap(10)] : [];
    return [
      [...date, ...first],
      [...between, ...second],
    ];
  }

  let page = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - BAND_H - 28;
  const heightOf = (lines: Line[]) =>
    lines.reduce((sum, line) => sum + line.height, 0);

  function newPage() {
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = TOP;
  }

  /** Draws lines from here down, carrying on to new pages as they fill. */
  function flow(lines: Line[]) {
    for (const line of lines) {
      if (y - line.height < BOTTOM) {
        newPage();
      }
      y -= line.height;
      line.draw(page, y);
    }
  }

  /** Draws a block whole, on a new page if it needs one. Only a block longer
   *  than a page is split. */
  function place(lines: Line[]) {
    const height = heightOf(lines);
    if (y - height < BOTTOM && height <= TOP - BOTTOM) {
      newPage();
    }
    flow(lines);
  }

  const heading = exportHeading(input, PDF_LOCALE);
  drawBand(page);
  drawMark(page, MARGIN_X, y - 24, 24);
  page.drawText("MindfulVerse", {
    color: C.indigo,
    font: bold,
    size: 12,
    x: MARGIN_X + 33,
    y: y - 16,
  });
  y -= 60;
  place([
    ...(await textLines(heading.title, {
      color: C.indigoDeep,
      face: bold,
      leading: 34,
      size: 28,
    })),
    gap(4),
    ...(await textLines(heading.subtitle, {
      color: C.inkSoft,
      leading: 16,
      size: 11.5,
    })),
    gap(26),
  ]);

  // The title never takes a page to itself: the first reflection starts under it.
  let underTitle = true;
  for (const section of input.sections) {
    let lead: Line[] = heading.sectionTitles
      ? [
          ...(await textLines(section.title, {
            color: C.indigo,
            face: bold,
            leading: 22,
            size: 17,
          })),
          gap(14),
        ]
      : [];
    for (const [i, item] of section.items.entries()) {
      const [first, second] = await itemParts(item, heading.itemDates);
      const whole = [...lead, ...first, ...second];
      const separator = i > 0 ? 36 : 0;
      if (y - separator - heightOf(whole) >= BOTTOM) {
        if (separator) {
          y -= separator / 2;
          page.drawLine({
            color: C.line,
            end: { x: PAGE_W - MARGIN_X, y },
            start: { x: MARGIN_X, y },
            thickness: 0.75,
          });
          y -= separator / 2;
        }
        place(whole);
      } else {
        if (!underTitle) {
          newPage();
        }
        if (y - heightOf(whole) >= BOTTOM) {
          place(whole);
        } else {
          // Longer than the room there is: its verse still stays in one piece.
          flow([...lead, ...first]);
          place(second);
        }
      }
      underTitle = false;
      lead = [];
    }
    y -= 34;
  }

  // Footers last, once the page count is known.
  const credit = hasTranslations(input) ? TRANSLATION_CREDIT : "";
  const pages = doc.getPages();
  for (const [i, p] of pages.entries()) {
    const count = `Page ${i + 1} of ${pages.length}`;
    const widthOf = (s: string) => font.widthOfTextAtSize(s, 8.5);
    for (const [label, x] of [
      ["mindfulverse.app", MARGIN_X],
      [credit, (PAGE_W - widthOf(credit)) / 2],
      [count, PAGE_W - MARGIN_X - widthOf(count)],
    ] as const) {
      p.drawText(label, { color: C.inkFaint, font, size: 8.5, x, y: 32 });
    }
  }

  return doc.save();
}
