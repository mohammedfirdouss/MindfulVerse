import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { arabicSurahName, ayahCount, revelationPlace } from "./surahNames";

const SURAHS = JSON.parse(
  readFileSync(
    join(import.meta.dirname, "../../apps/web/public/data/surahs.json"),
    "utf-8"
  )
) as { number: number; ayahCount: number }[];

describe("surahNames", () => {
  it("names every surah and none beyond", () => {
    for (let n = 1; n <= 114; n++) {
      expect(arabicSurahName(n)).toBeTruthy();
      expect(revelationPlace(n)).toMatch(/^(Meccan|Medinan)$/u);
    }
    expect(arabicSurahName(0)).toBeUndefined();
    expect(arabicSurahName(115)).toBeUndefined();
  });

  it("matches known places of revelation", () => {
    expect(revelationPlace(1)).toBe("Meccan");
    expect(revelationPlace(2)).toBe("Medinan");
    expect(revelationPlace(114)).toBe("Meccan");
  });

  it("drops the سورة prefix", () => {
    for (let n = 1; n <= 114; n++) {
      expect(arabicSurahName(n)).not.toMatch(/^سُورَةُ|^سورة/u);
    }
  });

  it("counts each surah's verses as the bundled list does", () => {
    for (const s of SURAHS) {
      expect(ayahCount(s.number)).toBe(s.ayahCount);
    }
    expect(SURAHS).toHaveLength(114);
    expect(ayahCount(0)).toBeUndefined();
    expect(ayahCount(115)).toBeUndefined();
  });
});
