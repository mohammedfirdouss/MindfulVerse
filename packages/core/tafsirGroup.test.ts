import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  coveringAyah,
  tafsirGroup,
  tafsirHeading,
  tafsirOpenLabel,
  tafsirReadingLine,
} from "./tafsirGroup";
import type { Ayah } from "./types";

const DATA = path.join(import.meta.dirname, "../../apps/web/public/data");
const read = <T>(file: string): T =>
  JSON.parse(fs.readFileSync(path.join(DATA, file), "utf-8")) as T;

const surah = (number: number, count: number): Ayah[] =>
  Array.from({ length: count }, (_, i) => ({
    arabic: "عربي",
    ayah: i + 1,
    surah: number,
    translation: "Text",
    verseKey: `${number}:${i + 1}`,
  }));

const numbers = (group: Ayah[]) => group.map((a) => a.ayah);

describe(tafsirGroup, () => {
  const ayahs = surah(50, 45);
  const indexed = [1, 6, 12, 16, 41];

  it("gives the same group from any verse in it", () => {
    for (const n of [12, 13, 14, 15]) {
      expect(numbers(tafsirGroup(indexed, ayahs, n))).toStrictEqual([
        12, 13, 14, 15,
      ]);
    }
  });

  it("runs the last group to the end of the surah", () => {
    expect(numbers(tafsirGroup(indexed, ayahs, 45))).toStrictEqual([
      41, 42, 43, 44, 45,
    ]);
  });

  it("is empty when nothing covers the verse", () => {
    expect(tafsirGroup([], ayahs, 3)).toStrictEqual([]);
    expect(tafsirGroup([5], ayahs, 3)).toStrictEqual([]);
  });

  it("puts every verse of the Qur'an in exactly one group", () => {
    const index = read<Record<string, number[]>>("tafsir-index.json");
    const surahs = read<{ number: number; ayahCount: number }[]>("surahs.json");
    let total = 0;
    for (const s of surahs) {
      const list = index[String(s.number)] ?? [];
      const whole = surah(s.number, s.ayahCount);
      const joined = list.flatMap((n) => numbers(tafsirGroup(list, whole, n)));
      expect(joined).toStrictEqual(numbers(whole));
      total += joined.length;
    }
    expect(total).toBe(6236);
  });
});

describe("group labels", () => {
  const ayahs = surah(50, 45);
  const four = ayahs.slice(11, 15);
  const one = ayahs.slice(0, 1);

  it("names the count and the range", () => {
    expect(tafsirHeading(four)).toBe("Ibn Kathir on 50:12 to 50:15");
    expect(tafsirReadingLine(four)).toBe(
      "You are reading the tafsir of 4 ayat, 50:12 to 50:15."
    );
    expect(tafsirOpenLabel(four)).toBe("Read the tafsir of 4 ayat");
  });

  it("stays plain for a single verse", () => {
    expect(tafsirHeading(one)).toBe("Ibn Kathir on 50:1");
    expect(tafsirReadingLine(one)).toBeNull();
    expect(tafsirOpenLabel(one)).toBe("Read the commentary");
    expect(tafsirHeading([])).toBe("Ibn Kathir");
  });

  it("names another scholar when asked", () => {
    expect(tafsirHeading(four, "As-Sa’di")).toBe("As-Sa’di on 50:12 to 50:15");
    expect(tafsirHeading([], "As-Sa’di")).toBe("As-Sa’di");
  });
});

describe(coveringAyah, () => {
  const idx = [1, 4, 8];

  it("finds the entry at or before the ayah", () => {
    expect(coveringAyah(idx, 1)).toBe(1);
    expect(coveringAyah(idx, 3)).toBe(1);
    expect(coveringAyah(idx, 4)).toBe(4);
    expect(coveringAyah(idx, 200)).toBe(8);
  });

  it("is null before the first entry or with no index", () => {
    expect(coveringAyah([5], 2)).toBeNull();
    expect(coveringAyah([], 2)).toBeNull();
  });
});
