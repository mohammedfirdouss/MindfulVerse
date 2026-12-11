// Guards the bundled Qur'an data the apps ship (apps/web/public/data).
// The checksums cover the words themselves, not the file layout: one changed
// letter fails, reordered keys don't. If a source really was updated, check
// the difference by hand first, then replace the checksum.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { hasRecitation } from "../packages/core/recitation.ts";

// build-data.mjs sets DATA_DIR to check new files before they are shipped.
const DATA =
  process.env.DATA_DIR ??
  path.resolve(import.meta.dirname, "../apps/web/public/data");
const read = (file) => JSON.parse(readFileSync(path.join(DATA, file), "utf-8"));

const surahs = read("surahs.json");
const perSurah = (dir) =>
  surahs.map(({ number }) => read(`${dir}/${number}.json`));
const quran = perSurah("quran");
const ayahs = quran.flat();
const keys = new Set(ayahs.map((a) => a.verseKey));

const sha256 = (parts) => {
  const hash = createHash("sha256");
  for (const part of parts) {
    hash.update(JSON.stringify(part));
    hash.update("\n");
  }
  return hash.digest("hex");
};
/** Each surah's { ayah: value } map as ordered [surah, ayah, value] rows. */
const rows = (dir) =>
  perSurah(dir).flatMap((map, i) =>
    Object.keys(map)
      .map(Number)
      .sort((a, b) => a - b)
      .map((ayah) => [i + 1, ayah, map[ayah]])
  );
const unknownKeys = (list) => list.filter((k) => !keys.has(k));

describe("the Qur'an text", () => {
  it("has 114 surahs and 6,236 ayahs", () => {
    expect(surahs.map((s) => s.number)).toStrictEqual(
      Array.from({ length: 114 }, (_, i) => i + 1)
    );
    expect(ayahs).toHaveLength(6236);
    expect(keys.size).toBe(6236);
  });

  it("numbers every ayah in order, with its Arabic and translation", () => {
    const wrong = [];
    for (const [i, list] of quran.entries()) {
      if (list.length !== surahs[i].ayahCount) {
        wrong.push(`surah ${i + 1} count`);
      }
      for (const [j, a] of list.entries()) {
        const inPlace =
          a.surah === i + 1 &&
          a.ayah === j + 1 &&
          a.verseKey === `${i + 1}:${j + 1}`;
        if (!inPlace || !a.arabic.trim() || !a.translation.trim()) {
          wrong.push(`${i + 1}:${j + 1}`);
        }
      }
    }
    expect(wrong).toStrictEqual([]);
  });

  it("searches the same translation it shows", () => {
    expect(read("search.json")).toStrictEqual(
      ayahs.map((a) => [a.verseKey, a.translation])
    );
  });
});

describe("the words are exactly the approved ones", () => {
  it.each([
    [
      "Arabic",
      () => ayahs.map((a) => [a.verseKey, a.arabic]),
      "fc260589f8060ebfef8cc2030b403c6f749e24ac6eea3d6face07be3f5022980",
    ],
    [
      "translation",
      () => ayahs.map((a) => [a.verseKey, a.translation]),
      "576e1ba6305ffaee61a7eefa5ee07a8f55e376fd8c3f41bf8dac461095f5c706",
    ],
    [
      "Ibn Kathir",
      () => rows("tafsir"),
      "eac998d9e8ae55a95a3d122f8daa6010ad9e409c754af252df718a711d282753",
    ],
    [
      "Al-Mukhtasar",
      () => rows("brief"),
      "038233dc93565133a88dcef365039447d124c4bf656f573105eef5ee6dfd1067",
    ],
    [
      "word meanings",
      () => rows("words"),
      "0f6f4c998a658e32287bf3ff881d669afcd53ed72254b961aaab58e997074636",
    ],
    [
      "surah introductions",
      () => perSurah("info").map((s) => [s.surah, s.text]),
      "dc57f7eabdfc9736e9954247d877568ea311ed21e142a93fb8b1d015ae5cb6c0",
    ],
    [
      "surah names",
      () => [...surahs, ...perSurah("info")].map((s) => s.name),
      "e4922bf8ff87c60cc32df8f9160daca270f133f3d2f2ec8f2a31e114b9aa7e66",
    ],
    [
      "passages",
      () =>
        read("themes.json").map((t) => [
          t.id,
          t.surah,
          t.ayahFrom,
          t.ayahTo,
          t.theme,
        ]),
      "f60120b4c0f1d469ce9d167edc4ac17f043158fbf36e4364bad8d15f8ae74d9d",
    ],
    [
      "topics",
      () => read("topics.json").map((t) => [t.name, t.verses]),
      "774823f91e8d42a407c9e785bafcb2eda41f707799d71b6a863564477a6d22c5",
    ],
    [
      "divisions",
      () => {
        const { hizb, juz, rub, sajda } = read("divisions.json");
        return [
          ...juz.map((j) => [j.n, j.first, j.last, j.opening]),
          ...hizb.map((h) => [h.n, h.first, h.last]),
          ...rub,
          ...sajda.map((s) => [s.key, s.type]),
        ];
      },
      "3b0143b2d1fe3c5298e901420b9bce1363e1285291fe0b53a14e39335590c116",
    ],
  ])("%s", (_, parts, checksum) => {
    expect(sha256(parts())).toBe(checksum);
  });
});

describe("every verse reference exists", () => {
  it("in sessions, feelings and topics", () => {
    const sessions = read("sessions.json").flatMap((s) =>
      s.steps.flatMap((step) => step.verseKeys)
    );
    const feelings = read("emotions.json").flatMap((e) => e.verseKeys);
    const topics = read("topics.json").flatMap((t) => t.verses);
    for (const list of [sessions, feelings, topics]) {
      expect(list.length).toBeGreaterThan(0);
      expect(unknownKeys(list)).toStrictEqual([]);
    }
  });

  it("in similar wording, and every shared word is in its verse", () => {
    const similar = read("similar.json");
    const words = new Map(
      ayahs.map((a) => [
        a.verseKey,
        a.arabic.split(/\s+/u).filter((w) => w !== "۞").length,
      ])
    );
    const bad = [];
    for (const [key, matches] of Object.entries(similar)) {
      expect(matches.length).toBeGreaterThan(0);
      for (const [other, ranges] of matches) {
        const count = words.get(other) ?? 0;
        const fits = ranges.every(
          ([from, to]) => from >= 1 && from <= to && to <= count
        );
        if (!words.has(key) || other === key || !fits) {
          bad.push(`${key} ${other}`);
        }
      }
    }
    expect(Object.keys(similar).length).toBeGreaterThan(1000);
    expect(bad).toStrictEqual([]);
  });

  it("in recitation timings, which fit the audio and the words", () => {
    // The source gives the length in whole seconds, and the last word can
    // run on a little past it.
    const SLACK_MS = 2000;
    const wrong = [];
    for (const [i, list] of quran.entries()) {
      const n = i + 1;
      const file = path.join(DATA, "recitation", `${n}.json`);
      if (existsSync(file) !== hasRecitation(n)) {
        wrong.push(`surah ${n} file`);
        continue;
      }
      if (!hasRecitation(n)) {
        continue;
      }
      const { ayahs: timings, duration } = read(`recitation/${n}.json`);
      if (timings.length !== list.length) {
        wrong.push(`surah ${n} count`);
      }
      let before = 0;
      for (const [j, { arabic, verseKey }] of list.entries()) {
        const [from, to, words] = timings[j] ?? [];
        const count = arabic.split(/\s+/u).filter((w) => w !== "۞").length;
        const fits =
          from >= before &&
          from < to &&
          to <= duration + SLACK_MS &&
          words.every(([w, start, end]) => w >= 1 && w <= count && start < end);
        if (!fits) {
          wrong.push(verseKey);
        }
        before = to;
      }
    }
    expect(wrong).toStrictEqual([]);
  });

  it("in divisions, and each juz opens with its own first words", () => {
    const { hizb, juz, rub, sajda } = read("divisions.json");
    const ranges = [...juz, ...hizb].flatMap((d) => [d.first, d.last]);
    expect(
      unknownKeys([...ranges, ...rub, ...sajda.map((s) => s.key)])
    ).toStrictEqual([]);
    const arabic = new Map(ayahs.map((a) => [a.verseKey, a.arabic]));
    const firstWords = (text, count) =>
      text
        .split(/\s+/u)
        .filter((w) => w !== "۞")
        .slice(0, count)
        .join(" ");
    for (const { first, opening } of juz) {
      expect(opening).toBe(
        firstWords(arabic.get(first), opening.split(" ").length)
      );
    }
  });

  it("in passages, which never run backwards", () => {
    const wrong = read("themes.json").filter(
      (t) =>
        t.ayahFrom > t.ayahTo ||
        unknownKeys([`${t.surah}:${t.ayahFrom}`, `${t.surah}:${t.ayahTo}`])
          .length > 0
    );
    expect(wrong).toStrictEqual([]);
  });

  it("in the commentary index, which matches the commentary", () => {
    const index = read("tafsir-index.json");
    for (const [i, map] of perSurah("tafsir").entries()) {
      const listed = index[i + 1];
      expect(listed).toStrictEqual(
        Object.keys(map)
          .map(Number)
          .sort((a, b) => a - b)
      );
      expect(unknownKeys(listed.map((a) => `${i + 1}:${a}`))).toStrictEqual([]);
    }
  });

  it("in short explanations: all ayahs, pointing back only to real text", () => {
    const wrong = [];
    for (const [i, map] of perSurah("brief").entries()) {
      for (const { ayah, verseKey } of quran[i]) {
        const value = map[ayah];
        const ok =
          typeof value === "number"
            ? value < ayah && typeof map[value] === "string"
            : Boolean(value?.trim());
        if (!ok) {
          wrong.push(verseKey);
        }
      }
    }
    expect(wrong).toStrictEqual([]);
  });

  it("in word meanings, which line up with the Arabic words", () => {
    const wrong = [];
    for (const [i, map] of perSurah("words").entries()) {
      for (const { arabic, ayah, verseKey } of quran[i]) {
        const spans = (map[ayah] ?? []).map((c) =>
          Array.isArray(c) ? c[0] : 1
        );
        const words = arabic.split(/\s+/u).filter((w) => w !== "۞");
        if (spans.reduce((sum, n) => sum + n, 0) !== words.length) {
          wrong.push(verseKey);
        }
      }
    }
    expect(wrong).toStrictEqual([]);
  });
});
