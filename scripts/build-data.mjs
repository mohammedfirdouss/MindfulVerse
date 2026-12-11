// build-data.mjs — reads raw Quran data and emits app-bundled JSON under apps/web/public/data/.
// Pure Node ESM. Run from repo root: `node scripts/build-data.mjs`.
// The new files are built in a temporary folder and must pass data.test.mjs
// before they replace the shipped ones.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { recitationAudioUrl } from "../packages/core/recitation.ts";
import { surahName, tidyIntroduction } from "./data-corrections.mjs";
import { replaceData } from "./replace-data.mjs";

const __dirname = import.meta.dirname;
const ROOT = path.resolve(__dirname, "..");
const QUL = path.join(ROOT, "QUL copy");
const DATA = path.join(ROOT, "apps", "web", "public", "data");
const WORK = path.join(__dirname, ".tmp-data");
const HANDMADE = ["emotions.json", "sessions.json"];
const TOPIC_MAX_VERSES = 50;

// Word by word: the verses where one meaning covers two Arabic words, or one
// Arabic word carries two meanings. Keyed by verse, then by the position of
// the cell: [Arabic words it spans, meanings it holds]. Every other word pairs
// one to one. The meanings themselves are never edited.
const WORD_GROUPS = {
  "13:37": { 7: [2, 1] },
  "15:7": { 0: [1, 2] },
  "27:20": { 3: [1, 2] },
  "2:181": { 2: [2, 1] },
  "36:22": { 0: [1, 2] },
  "37:130": { 2: [2, 1] },
  "8:6": { 3: [2, 1] },
};
// Marks that sit between words in the Arabic text and are not words.
const NOT_A_WORD = new Set(["۞"]);

/**
 * Resolve the "directory-named-file" quirk: some sources are named e.g.
 * `foo.json` but are actually a directory containing `foo.json` inside.
 * Given an expected path, return the real file path.
 */
function resolveFile(expected) {
  if (!fs.existsSync(expected)) {
    throw new Error(`Source not found: ${expected}`);
  }
  const stat = fs.statSync(expected);
  if (stat.isFile()) {
    return expected;
  }
  if (stat.isDirectory()) {
    const inner = path.join(expected, path.basename(expected));
    if (fs.existsSync(inner) && fs.statSync(inner).isFile()) {
      return inner;
    }
    // Fall back to the sole file inside the directory.
    const entries = fs
      .readdirSync(expected)
      .filter((e) => fs.statSync(path.join(expected, e)).isFile());
    if (entries.length === 1) {
      return path.join(expected, entries[0]);
    }
    throw new Error(`Could not resolve file inside directory: ${expected}`);
  }
  throw new Error(`Unexpected node type: ${expected}`);
}

function readJSON(expected) {
  return JSON.parse(fs.readFileSync(resolveFile(expected), "utf-8"));
}

/**
 * Strip HTML to readable plain text.
 * - block-level tags -> paragraph breaks
 * - <br> -> newline
 * - remaining tags removed
 * - decode common entities
 * - collapse runs of whitespace but preserve paragraph breaks (\n\n)
 */
function stripHtml(html) {
  if (html === null || html === undefined) {
    return "";
  }
  let s = String(html);
  // Convert closing block tags to paragraph separators.
  s = s.replaceAll(
    /<\/(p|div|h[1-6]|li|ul|ol|blockquote|tr|table)>/giu,
    "\n\n"
  );
  // <br> and opening list items -> newline.
  s = s.replaceAll(/<br\s*\/?>/giu, "\n");
  s = s.replaceAll(/<li[^>]*>/giu, "\n- ");
  // Remove all remaining tags.
  s = s.replaceAll(/<[^>]+>/gu, "");
  // Decode common named + numeric entities.
  s = s
    .replaceAll(/&nbsp;/giu, " ")
    .replaceAll(/&amp;/giu, "&")
    .replaceAll(/&quot;/giu, '"')
    .replaceAll(/&#0*39;/giu, "'")
    .replaceAll(/&apos;/giu, "'")
    .replaceAll(/&lt;/giu, "<")
    .replaceAll(/&gt;/giu, ">")
    .replaceAll(/&#x2f;/giu, "/")
    .replaceAll(/&#(\d+);/gu, (_, d) => {
      const cp = Number(d);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : _;
    });
  // Normalize newlines: collapse 3+ into exactly 2 (paragraph break).
  // First, trim spaces on each line and drop spaces around newlines.
  s = s.replaceAll(/[ \t]*\n[ \t]*/gu, "\n");
  // Collapse horizontal whitespace runs within lines.
  s = s.replaceAll(/[ \t]{2,}/gu, " ");
  // Collapse 3+ newlines to 2.
  s = s.replaceAll(/\n{3,}/gu, "\n\n");
  return s.trim();
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

/**
 * The Ibn Kathir source opens entries (and marks covered verses mid-entry)
 * with `<p class="en translation">…(N)</p>` blocks quoting the verse in the
 * source's own English rendering. The app's translation is Itani, so swap
 * each of those blocks for the verbatim Itani text of that verse — the verse
 * number lives in the paragraph's trailing `(N)`. Blocks whose verse can't be
 * resolved are left as-is rather than dropped.
 */
function swapEmbeddedTranslations(html, surah, trByKey) {
  if (html === null || html === undefined) {
    return html;
  }
  return String(html).replaceAll(
    /<p class="en translation"[^>]*>([\s\S]*?)<\/p>/giu,
    (match, inner) => {
      const nums = [...inner.matchAll(/\((\d{1,3})\)/gu)];
      const last = nums.length ? Number(nums.at(-1)[1]) : Number.NaN;
      const itani = trByKey.get(`${surah}:${last}`);
      if (!itani) {
        return match;
      }
      return `<p>${itani.trim()} (${surah}:${last})</p>`;
    }
  );
}

function build(dir) {
  ensureDir(path.join(dir, "quran"));
  ensureDir(path.join(dir, "tafsir"));
  ensureDir(path.join(dir, "info"));

  // ---- Load sources ----
  const ayahMeta = readJSON(
    path.join(QUL, "Quran metadata", "quran-metadata-ayah.json")
  );
  const surahNames = readJSON(
    path.join(QUL, "Quran metadata", "quran-metadata-surah-name.json")
  );
  const tafsir = readJSON(
    path.join(QUL, "Tafsirs", "en-tafisr-ibn-kathir.json")
  );
  // Translation: Talal Itani (ClearQuran), CC BY-NC-ND 4.0 — attribution required,
  // verbatim only (NoDerivs), and NON-COMMERCIAL: a commercial-safe translation
  // (or written permission) is a hard blocker before any billing ships. See ROADMAP.
  const itani = readJSON(path.join(ROOT, "raw-data", "en-itani.json"));

  // ---- Build translation lookup keyed by "surah:ayah" ----
  const trByKey = new Map();
  for (const row of itani.quran) {
    trByKey.set(`${row.chapter}:${row.verse}`, row.text);
  }

  // ---- Group ayahs by surah, count per surah ----
  const bySurah = new Map(); // surah -> array of ayah objects
  const ayahCounts = new Map(); // surah -> max ayah number seen
  let totalAyahs = 0;
  const missingTranslations = [];

  for (const key of Object.keys(ayahMeta)) {
    const m = ayahMeta[key];
    const surah = m.surah_number;
    const ayah = m.ayah_number;
    const verseKey = m.verse_key || `${surah}:${ayah}`;
    const translation = trByKey.get(verseKey) ?? "";
    if (!trByKey.has(verseKey)) {
      missingTranslations.push(verseKey);
    }

    // Strip trailing ayah-number glyph (Arabic-Indic digits) if present.
    // e.g. "... ٱلرَّحِيمِ ١" -> drop the trailing " ١".
    const arabic = m.text
      .trim()
      .replace(/[\s۝]*[٠-٩۰-۹]+$/u, "")
      .trim();

    const obj = { surah, ayah, verseKey, arabic, translation };
    if (!bySurah.has(surah)) {
      bySurah.set(surah, []);
    }
    bySurah.get(surah).push(obj);
    ayahCounts.set(surah, Math.max(ayahCounts.get(surah) ?? 0, ayah));
    totalAyahs++;
  }

  // ---- Write quran/{surah}.json ----
  const surahNumbers = [...bySurah.keys()].sort((a, b) => a - b);
  for (const surah of surahNumbers) {
    const arr = bySurah.get(surah).sort((a, b) => a.ayah - b.ayah);
    fs.writeFileSync(
      path.join(dir, "quran", `${surah}.json`),
      JSON.stringify(arr)
    );
  }

  // ---- surahs.json ----
  const surahsMeta = surahNumbers.map((number) => {
    const meta = surahNames[String(number)];
    const name = surahName(
      number,
      meta?.name_simple || meta?.name || `Surah ${number}`
    );
    return { number, name, ayahCount: ayahCounts.get(number) };
  });
  fs.writeFileSync(
    path.join(dir, "surahs.json"),
    JSON.stringify(surahsMeta, null, 0)
  );

  // ---- tafsir/{surah}.json ----
  // Group tafsir entries by surah -> { "<ayah>": cleanedText }.
  const tafsirBySurah = new Map();
  for (const vk of Object.keys(tafsir)) {
    const [sStr, aStr] = vk.split(":");
    const s = Number(sStr);
    const a = Number(aStr);
    if (!Number.isFinite(s) || !Number.isFinite(a)) {
      continue;
    }
    const raw = swapEmbeddedTranslations(tafsir[vk]?.text, s, trByKey);
    const cleaned = stripHtml(raw);
    if (!cleaned) {
      continue;
    } // omit empty
    if (!tafsirBySurah.has(s)) {
      tafsirBySurah.set(s, {});
    }
    tafsirBySurah.get(s)[String(a)] = cleaned;
  }
  let surahsWithTafsir = 0;
  for (const s of [...tafsirBySurah.keys()].sort((a, b) => a - b)) {
    const map = tafsirBySurah.get(s);
    if (Object.keys(map).length === 0) {
      continue;
    }
    surahsWithTafsir++;
    fs.writeFileSync(
      path.join(dir, "tafsir", `${s}.json`),
      JSON.stringify(map)
    );
  }

  // ---- info/{surah}.json ----
  const surahInfo = readJSON(
    path.join(QUL, "Surah Info", "surah-info-en.json")
  );
  let infoWritten = 0;
  const missingInfo = [];
  for (let n = 1; n <= 114; n++) {
    const entry = surahInfo[String(n)];
    const text = stripHtml(entry?.text);
    if (!entry || !text) {
      missingInfo.push(n);
      continue;
    }
    fs.writeFileSync(
      path.join(dir, "info", `${n}.json`),
      JSON.stringify({
        surah: n,
        name: surahName(n, entry.surah_name ?? ""),
        text: tidyIntroduction(n, text),
      })
    );
    infoWritten++;
  }

  // ---- themes.json ----
  const db = new DatabaseSync(
    resolveFile(path.join(QUL, "Ayah Theme", "ayah-themes.db")),
    { readOnly: true }
  );
  const rows = db
    .prepare(
      "SELECT theme, surah_number, ayah_from, ayah_to FROM themes ORDER BY surah_number, ayah_from, ayah_to, rowid"
    )
    .all();
  db.close();
  const themes = rows.map((r, i) => ({
    id: i,
    theme: r.theme,
    surah: r.surah_number,
    ayahFrom: r.ayah_from,
    ayahTo: r.ayah_to,
  }));
  fs.writeFileSync(path.join(dir, "themes.json"), JSON.stringify(themes));

  // ---- topics.json ----
  // Verses grouped by topic, from the Quranic Arabic Corpus topic index (via
  // QUL). Kept: named topics (not the lowercase sub-entries that only make
  // sense under a parent) with 2 to TOPIC_MAX_VERSES verses. Topics listing
  // exactly the same verses are merged under the shortest name.
  const topicsDb = new DatabaseSync(
    resolveFile(path.join(QUL, "Topics and Concepts in Quran", "topics.db")),
    { readOnly: true }
  );
  const topicRows = topicsDb
    .prepare("SELECT name, ayahs FROM topics WHERE ayahs != '' ORDER BY name")
    .all();
  topicsDb.close();
  const topicByVerses = new Map();
  for (const r of topicRows) {
    const name = String(r.name).split(/\s+/u).filter(Boolean).join(" ");
    const verses = String(r.ayahs)
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    const named = /^\p{Lu}/u.test(name);
    if (!named || verses.length < 2 || verses.length > TOPIC_MAX_VERSES) {
      continue;
    }
    const key = verses.join(",");
    const kept = topicByVerses.get(key);
    if (!kept || name.length < kept.name.length) {
      topicByVerses.set(key, { name, verses });
    }
  }
  const topics = [...topicByVerses.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "en")
  );
  fs.writeFileSync(path.join(dir, "topics.json"), JSON.stringify(topics));

  // ---- similar.json ----
  // Verses worded almost the same, from QUL's matching ayahs, best match
  // first. Each match keeps the word positions it shares (1-based, counting
  // only words, so not NOT_A_WORD marks) as inclusive [from, to] ranges.
  const matching = readJSON(
    path.join(QUL, "Similar Ayah", "matching-ayah.json")
  );
  const similar = {};
  for (const [key, matches] of Object.entries(matching)) {
    const kept = matches
      .filter((m) => m.matched_ayah_key !== key)
      .toSorted((a, b) => b.score - a.score)
      .map((m) => [
        m.matched_ayah_key,
        m.match_words.map((r) => [r[0], r.at(-1)]),
      ]);
    if (kept.length > 0) {
      similar[key] = kept;
    }
  }
  fs.writeFileSync(path.join(dir, "similar.json"), JSON.stringify(similar));

  // ---- recitation/{surah}.json ----
  // When each ayah and word is recited in Abdul Basit's murattal (one file
  // per surah on Quran Foundation's server), from QUL's segments. An ayah is
  // [from, to] in ms into the file, then its words as [word, start, end] in
  // ms from the ayah's start. Broken entries are dropped, as are all the
  // words of an ayah numbered past its end (QUL splits a word there). A surah
  // whose ayahs overlap or whose words fall outside their ayah is left out.
  const RECITER = path.join(
    QUL,
    "recitiation and segments data",
    "surah-recitation-abdul-basit-abdul-samad"
  );
  const segments = readJSON(path.join(RECITER, "segments.json"));
  const audio = readJSON(path.join(RECITER, "surah.json"));
  const SLACK_MS = 500;
  ensureDir(path.join(dir, "recitation"));
  const noTimings = [];
  for (const n of surahNumbers) {
    const ayahs = [];
    let ok = true;
    let before = 0;
    for (const a of bySurah.get(n)) {
      const s = segments[a.verseKey];
      const count = a.arabic
        .split(/\s+/u)
        .filter((w) => !NOT_A_WORD.has(w)).length;
      const from = s.timestamp_from;
      const to = s.timestamp_to;
      let words = s.segments
        .filter((w) => w.length === 3 && w[1] < w[2])
        .map(([w, start, end]) => [w, start - from, end - from]);
      if (words.some(([w]) => w < 1 || w > count)) {
        words = [];
      }
      const outside = words.some(
        ([, start, end]) => start < -SLACK_MS || end > to - from + SLACK_MS
      );
      if (from < before || to <= from || outside) {
        ok = false;
      }
      before = to;
      ayahs.push([from, to, words]);
    }
    if (audio[n].audio_url !== recitationAudioUrl(n)) {
      throw new Error(`Unexpected audio for surah ${n}`);
    }
    if (ok) {
      fs.writeFileSync(
        path.join(dir, "recitation", `${n}.json`),
        JSON.stringify({ ayahs, duration: audio[n].duration * 1000 })
      );
    } else {
      noTimings.push(n);
    }
  }
  console.log(`recitation left out:   ${noTimings.join(", ") || "none"}`);

  // ---- words/{surah}.json ----
  // English word meanings by Dr. Shehnaz Shaikh and Ms. Kausar Khatri, as
  // published on quranwbw.com, used with the authors' permission and copied
  // exactly. A cell is a plain meaning for one Arabic word, or
  // [Arabic words spanned, ...meanings] for the few that do not pair 1:1.
  const wordSource = readJSON(
    path.join(QUL, "Word by word", "quranwbw-english.json")
  );
  ensureDir(path.join(dir, "words"));
  let wordCount = 0;
  for (const n of surahNumbers) {
    const out = {};
    for (const a of bySurah.get(n)) {
      const meanings = wordSource[n]?.[a.ayah]?.[0];
      if (!Array.isArray(meanings)) {
        throw new TypeError(`No word meanings for ${a.verseKey}`);
      }
      const arabic = a.arabic.split(/\s+/u).filter((w) => !NOT_A_WORD.has(w));
      const groups = WORD_GROUPS[a.verseKey] ?? {};
      const cells = [];
      let used = 0;
      let spanned = 0;
      while (used < meanings.length) {
        const [span, take] = groups[cells.length] ?? [1, 1];
        const mine = meanings.slice(used, used + take);
        cells.push(span === 1 && take === 1 ? mine[0] : [span, ...mine]);
        used += take;
        spanned += span;
      }
      if (spanned !== arabic.length) {
        throw new Error(
          `Word meanings do not line up with the Arabic in ${a.verseKey}`
        );
      }
      wordCount += meanings.length;
      out[String(a.ayah)] = cells;
    }
    fs.writeFileSync(path.join(dir, "words", `${n}.json`), JSON.stringify(out));
  }
  console.log(`word meanings written: ${wordCount}`);

  // ---- brief/{surah}.json ----
  // Al-Mukhtasar: a short explanation of every verse, from the Tafsir Center
  // for Quranic Studies (via QUL). A verse holds its text, or the number of
  // the earlier verse it is explained together with. Only markup and stray
  // spacing are removed; the words are never edited.
  const briefSource = readJSON(
    path.join(QUL, "Tafsirs", "en-al-mukhtasar.json")
  );
  ensureDir(path.join(dir, "brief"));
  let briefCount = 0;
  for (const n of surahNumbers) {
    const out = {};
    for (const a of bySurah.get(n)) {
      const entry = briefSource[a.verseKey];
      if (typeof entry === "string") {
        const [s, v] = entry.split(":").map(Number);
        if (s !== n || !(v < a.ayah)) {
          throw new Error(`Unexpected shared explanation at ${a.verseKey}`);
        }
        out[String(a.ayah)] = v;
        continue;
      }
      const text = stripHtml(entry?.text);
      if (!text) {
        throw new Error(`No short explanation for ${a.verseKey}`);
      }
      out[String(a.ayah)] = text;
      briefCount++;
    }
    fs.writeFileSync(path.join(dir, "brief", `${n}.json`), JSON.stringify(out));
  }
  console.log(`short explanations:    ${briefCount}`);

  // ---- tafsir-index.json ----
  // Which ayahs carry a direct tafsir entry, per surah. Lets the reader show
  // accurate commentary links without eagerly downloading megabytes of tafsir.
  const tafsirIndex = {};
  for (let n = 1; n <= 114; n++) {
    const entries = tafsirBySurah.get(n);
    tafsirIndex[n] = entries
      ? Object.keys(entries)
          .map(Number)
          .sort((a, b) => a - b)
      : [];
  }
  fs.writeFileSync(
    path.join(dir, "tafsir-index.json"),
    JSON.stringify(tafsirIndex)
  );

  // ---- search.json ----
  // Compact translation search index: [verseKey, translation] pairs.
  // Loaded on demand only when the user searches (metered-data friendly).
  const search = [];
  for (const n of surahNumbers) {
    for (const a of bySurah.get(n)) {
      search.push([a.verseKey, a.translation]);
    }
  }
  fs.writeFileSync(path.join(dir, "search.json"), JSON.stringify(search));

  // ---- divisions.json ----
  // Juz / hizb / quarter / sajdah boundaries for juz reading and the inline
  // mushaf marks. `opening` is copied verbatim so the juz list needn't load
  // surah files just to label its rows.
  const metadata = (name) =>
    Object.values(
      readJSON(path.join(QUL, "Quran metadata", `quran-metadata-${name}.json`))
    );
  const firstWords = (key, n = 3) => {
    const [s, a] = key.split(":").map(Number);
    const ayah = bySurah.get(s).find((x) => x.ayah === a);
    if (!ayah) {
      throw new Error(`firstWords: no ayah found for key ${key}`);
    }
    const words = ayah.arabic.split(/\s+/u).filter((w) => !/^[۞۩]$/u.test(w));
    return words.slice(0, n).join(" ");
  };
  const byNumber = (field) => (x, y) => x[field] - y[field];
  const divisions = {
    juz: metadata("juz")
      .sort(byNumber("juz_number"))
      .map((j) => ({
        n: j.juz_number,
        first: j.first_verse_key,
        last: j.last_verse_key,
        opening: firstWords(j.first_verse_key),
      })),
    hizb: metadata("hizb")
      .sort(byNumber("hizb_number"))
      .map((h) => ({
        n: h.hizb_number,
        first: h.first_verse_key,
        last: h.last_verse_key,
      })),
    rub: metadata("rub")
      .sort(byNumber("rub_number"))
      .map((r) => r.first_verse_key),
    sajda: metadata("sajda")
      .sort(byNumber("sajdah_number"))
      .map((s) => ({ key: s.verse_key, type: s.sajdah_type })),
  };
  fs.writeFileSync(path.join(dir, "divisions.json"), JSON.stringify(divisions));

  // ---- Summary ----
  console.log("=== build-data summary ===");
  console.log(`tafsir index surahs:   ${Object.keys(tafsirIndex).length}`);
  console.log(`search entries:        ${search.length}`);
  console.log(
    `divisions:             ${divisions.juz.length} juz, ${divisions.hizb.length} hizb, ${divisions.rub.length} rub, ${divisions.sajda.length} sajdah`
  );
  console.log(`surahs written:        ${surahNumbers.length}`);
  console.log(`total ayahs:           ${totalAyahs}`);
  console.log(`surahs with tafsir:    ${surahsWithTafsir}`);
  console.log(`themes:                ${themes.length}`);
  console.log(`surah info written:    ${infoWritten}`);
  if (missingInfo.length) {
    console.log(`WARNING missing surah info: ${missingInfo.join(", ")}`);
  }
  if (missingTranslations.length) {
    console.log(
      `WARNING missing translations: ${missingTranslations.length} (e.g. ${missingTranslations.slice(0, 5).join(", ")})`
    );
  } else {
    console.log(`missing translations:  0`);
  }
  console.log("--- spot-check surah 1 ayah 1 ---");
  const s1 = bySurah.get(1).find((x) => x.ayah === 1);
  console.log(`arabic:      ${s1.arabic}`);
  console.log(`translation: ${s1.translation}`);
  const t11 = tafsirBySurah.get(1)?.["1"] ?? "(none)";
  console.log(`tafsir[1:1]: ${t11.slice(0, 200)}`);
}

function check(dir) {
  const { status } = spawnSync(
    process.execPath,
    [
      path.join(ROOT, "node_modules", "vitest", "vitest.mjs"),
      "run",
      "scripts/data.test.mjs",
    ],
    { cwd: ROOT, env: { ...process.env, DATA_DIR: dir }, stdio: "inherit" }
  );
  if (status !== 0) {
    throw new Error(
      `The new data failed its checks, so the shipped data was not changed. Compare it in ${dir}`
    );
  }
}

const changed = replaceData({
  build,
  check,
  handmade: HANDMADE,
  live: DATA,
  work: WORK,
});
console.log(`files changed:         ${changed.length}`);
for (const file of changed) {
  console.log(`  ${file}`);
}
