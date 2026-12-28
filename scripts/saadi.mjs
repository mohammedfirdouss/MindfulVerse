// Tafsir as-Sa'di (Arabic) for the "Deeper look" sheet, built by
// build-data.mjs from QUL's "Tafsir As-Saadi (Arabic)" (resource 308,
// updated 28 December 2026) into
//   tafsir-saadi/{surah}.json  { "<ayah>": { intro?, text } }
//   tafsir-saadi-index.json    { "<surah>": [ayahs that start a group] }
//
// Licence: QUL shares it under QuranEnc.com's terms. Use in apps is allowed
// as long as the text is not changed and the source is credited.
// https://qul.tarteel.ai/resources/tafsir/tafsir-as-saadi-arabic?tab=licence
//
// The source is { "s:a": { text, ayah_keys? } | "s:a" }. An object starts a
// group of verses explained together; every other verse of the group holds
// the key of the verse that starts it ("1:2": "1:1").
//
// Each text becomes paragraphs. The words are never changed: tags are dropped,
// spaces are tidied, and the Qur'an it quotes is kept apart so it can be shown
// as a quote.
// - <p> and <div> are paragraphs. Inside one, a line break the source starts
//   at the left edge is a new paragraph; a break followed by indentation only
//   wraps a long line, so it is a space.
// - A span whose class has "brown" is the Qur'an (`{...}`), a quoted word
//   (`«...»`) or the verse numbers a part explains (`{285 ـ 286}`). Other
//   spans only colour the author's own words; they stay plain text.
// - The lines that open a surah, before any <div> or other paragraph, are
//   kept apart as `intro`: plain <p> lines ("وهي مكية", the basmala) and the
//   printed edition's volume headings ("المجلد الثالث من تيسير ...").
//
// A paragraph is a list of runs: a string is the tafsir's own words, a
// one-item array is a quote.

import fs from "node:fs";
import path from "node:path";

const SURAHS = 114;
const TAG = /<(\/?)([a-z]+)\b([^>]*)>/giu;
const QUOTE_CLASS = /\bbrown\b/u;
// QUL marks some plain opening lines with a wrong language (sd, de, ur, ps);
// only lang="ar" marks the commentary itself.
const AR_LANG = /\blang="ar"/u;
// QUL now also marks the basmala and "وهي مكية" lines lang="ar"; those still
// open the surah. Any other lang="ar" opening <p> is commentary (23:1).
const HARAKAT = /[\u064B-\u0652\u0670]/gu;
const INTRO_LINE = /^(بسم الله|وهي م|قيل م|تقدم الكلام على البسملة)/u;
const SPACES = /\s+/gu;
// A line break the source starts at the left edge: a new paragraph.
const NEW_LINE = /\n(?=\S)/gu;
const BREAK = "<br>";
// The printed edition's volume heading, at the start of 7, 12, 18, 28, 38, 49.
const VOLUME = /المجلد \S+ من تيسير/u;

const ENTITIES = { amp: "&", gt: ">", lt: "<", nbsp: "\u00A0", quot: '"' };

function decode(text) {
  return text.replaceAll(/&(#\d+|[a-z]+);/giu, (whole, name) => {
    if (name.startsWith("#")) {
      return String.fromCodePoint(Number(name.slice(1)));
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** The text with every tag removed and every space dropped: what the
 *  paragraphs must spell out, letter for letter. */
export function lettersOf(html) {
  return decode(String(html ?? "").replaceAll(TAG, "")).replaceAll(SPACES, "");
}

function addText(paragraph, text, quote) {
  if (!text) {
    return;
  }
  const { runs } = paragraph;
  const last = runs.at(-1);
  if (quote && Array.isArray(last)) {
    last[0] += text;
  } else if (!quote && typeof last === "string") {
    runs[runs.length - 1] = last + text;
  } else {
    runs.push(quote ? [text] : text);
  }
}

/** Back-to-back quotes, such as "{2}{الحمد لله}", become one run when the
 *  source's spans touch. Split them at "}{" so a verse number keeps its own
 *  style; the letters are unchanged. */
function splitTouchingQuotes(runs) {
  return runs.flatMap((run) =>
    Array.isArray(run)
      ? run[0].split(/(?<=\})(?=\{)/u).map((part) => [part])
      : [run]
  );
}

/** One space between words, none at either end of the paragraph. */
function tidySpaces(runs) {
  const out = [];
  let afterSpace = true;
  for (const run of runs) {
    const quote = Array.isArray(run);
    let text = (quote ? run[0] : run).replaceAll(SPACES, " ");
    if (afterSpace && text.startsWith(" ")) {
      text = text.slice(1);
    }
    if (!text) {
      continue;
    }
    afterSpace = text.endsWith(" ");
    out.push(quote ? [text] : text);
  }
  const last = out.at(-1);
  if (last !== undefined && afterSpace) {
    const trimmed = (Array.isArray(last) ? last[0] : last).slice(0, -1);
    if (trimmed) {
      out[out.length - 1] = Array.isArray(last) ? [trimmed] : trimmed;
    } else {
      out.pop();
    }
  }
  return out;
}

/** The text as { intro?, text }, each a list of paragraphs of runs. Throws
 *  on a tag it does not know or on spans that do not close, so a change in
 *  the source is never shown half read. */
export function saadiEntry(html) {
  const source = String(html ?? "").replaceAll(NEW_LINE, `\n${BREAK}`);
  // `opening`: in a <p> before any <div>; `plain`: that <p> has no lang.
  const blocks = [{ opening: false, plain: false }];
  const paragraphs = [{ block: 0, runs: [] }];
  // One entry per open span: whether it is a quote.
  const open = [];
  let seenDiv = false;
  let from = 0;
  const startParagraph = () =>
    paragraphs.push({ block: blocks.length - 1, runs: [] });

  for (const match of source.matchAll(TAG)) {
    addText(
      paragraphs.at(-1),
      decode(source.slice(from, match.index)),
      open.includes(true)
    );
    from = match.index + match[0].length;
    const [, closing, name, attributes] = match;
    const tag = name.toLowerCase();
    if (tag === "br") {
      startParagraph();
    } else if (tag === "p" || tag === "div") {
      if (tag === "div") {
        seenDiv = true;
      }
      const opening = !closing && tag === "p" && !seenDiv;
      blocks.push({ opening, plain: opening && !AR_LANG.test(attributes) });
      startParagraph();
    } else if (tag !== "span") {
      throw new Error(`Unknown tag <${tag}>`);
    } else if (closing) {
      if (open.length === 0) {
        throw new Error("A </span> closes nothing");
      }
      open.pop();
    } else {
      open.push(QUOTE_CLASS.test(attributes));
    }
  }
  addText(paragraphs.at(-1), decode(source.slice(from)), open.includes(true));
  if (open.length > 0) {
    throw new Error("A <span> is never closed");
  }

  const tidy = paragraphs
    .map((p) => ({
      block: p.block,
      runs: splitTouchingQuotes(tidySpaces(p.runs)),
    }))
    .filter((p) => p.runs.length > 0);
  const blockText = (block) =>
    tidy
      .filter((p) => p.block === block)
      .flatMap((p) => p.runs)
      .join("");
  for (const p of tidy) {
    const { opening, plain } = blocks[p.block];
    const text = blockText(p.block);
    p.intro =
      opening &&
      (plain ||
        VOLUME.test(text) ||
        INTRO_LINE.test(text.replaceAll(HARAKAT, "")));
  }
  // Only the opening lines: once the commentary starts, a plain <p> is part
  // of it, so the order of the words never changes.
  const opening = tidy.findIndex((p) => !p.intro);
  const split = opening === -1 ? tidy.length : opening;
  const intro = tidy.slice(0, split).map((p) => p.runs);
  const text = tidy.slice(split).map((p) => p.runs);
  return intro.length > 0 ? { intro, text } : { text };
}

/** All the letters an entry holds, spaces dropped, to compare with
 *  lettersOf(). */
export function entryLetters(entry) {
  return [...(entry.intro ?? []), ...entry.text]
    .flat()
    .map((run) => (Array.isArray(run) ? run[0] : run))
    .join("")
    .replaceAll(SPACES, "");
}

function parseKey(key) {
  const [surah, ayah] = key.split(":").map(Number);
  if (!(Number.isInteger(surah) && Number.isInteger(ayah))) {
    throw new TypeError(`Unexpected as-Sa'di key ${key}`);
  }
  return { ayah, surah };
}

/**
 * Writes the per-surah files and the index into `dir` from the parsed
 * source. Only the verse that starts a group carries text; the app shows it
 * for every verse up to the next group (packages/core/tafsirGroup.ts), so
 * this checks that each group is one unbroken run of verses.
 * Returns the number of groups and the bytes written.
 */
export function writeSaadi(source, dir) {
  const bySurah = new Map();
  for (const [key, value] of Object.entries(source)) {
    const { surah, ayah } = parseKey(key);
    if (!bySurah.has(surah)) {
      bySurah.set(surah, []);
    }
    bySurah.get(surah).push({ ayah, key, value });
  }

  const out = path.join(dir, "tafsir-saadi");
  fs.mkdirSync(out, { recursive: true });
  const index = {};
  let bytes = 0;
  let groups = 0;
  for (let n = 1; n <= SURAHS; n++) {
    const verses = (bySurah.get(n) ?? []).sort((a, b) => a.ayah - b.ayah);
    if (verses[0]?.ayah !== 1 || typeof verses[0].value !== "object") {
      throw new Error(`as-Sa'di has no commentary starting at ${n}:1`);
    }
    const entries = {};
    let head = null;
    for (const { ayah, key, value } of verses) {
      if (typeof value === "string") {
        if (value !== head?.key) {
          throw new Error(
            `as-Sa'di ${key} points to ${value}, not ${head?.key}`
          );
        }
        head.members.push(key);
        continue;
      }
      if (head?.value.ayah_keys) {
        checkMembers(head);
      }
      head = { key, members: [key], value };
      const entry = saadiEntry(value.text);
      // Not one letter added, lost or changed: only spaces and tags differ.
      if (entryLetters(entry) !== lettersOf(value.text)) {
        throw new Error(`as-Sa'di ${key} does not read word for word`);
      }
      entries[String(ayah)] = entry;
    }
    if (head?.value.ayah_keys) {
      checkMembers(head);
    }
    const json = JSON.stringify(entries);
    bytes += Buffer.byteLength(json);
    groups += Object.keys(entries).length;
    fs.writeFileSync(path.join(out, `${n}.json`), json);
    index[n] = Object.keys(entries)
      .map(Number)
      .sort((a, b) => a - b);
  }
  fs.writeFileSync(
    path.join(dir, "tafsir-saadi-index.json"),
    JSON.stringify(index)
  );
  return { bytes, groups };
}

// Where a group's own list of verses disagrees with the verses pointing to
// it, and the pointers are right. 38:48 also lists 38:49, but 38:49 starts
// its own group (on 38:49 to 38:54) and 38:48 explains 38:48 only.
const KNOWN_LISTS = { "38:48": "38:48,38:49" };

/** A group's own list of its verses must match the verses pointing to it. */
function checkMembers(head) {
  const listed = head.value.ayah_keys.join(",");
  if (listed !== head.members.join(",") && KNOWN_LISTS[head.key] !== listed) {
    throw new Error(
      `as-Sa'di ${head.key} lists ${listed} but covers ${head.members.join(",")}`
    );
  }
}
