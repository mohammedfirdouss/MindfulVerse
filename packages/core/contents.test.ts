import { describe, expect, it } from "vitest";

import { contentsSections, filterSurahs, foldName } from "./contents";
import type { SurahMeta, Theme } from "./types";

const surahs: SurahMeta[] = [
  { ayahCount: 7, name: "Al-Fatihah", number: 1 },
  { ayahCount: 286, name: "Al-Baqarah", number: 2 },
  { ayahCount: 200, name: "Ali 'Imran", number: 3 },
  { ayahCount: 78, name: "Ar-Rahman", number: 55 },
];

describe(foldName, () => {
  it("drops case, marks and punctuation", () => {
    expect(foldName("Ali 'Imrān")).toBe("aliimran");
    expect(foldName("Al-Fatihah")).toBe("alfatihah");
  });
});

describe(filterSurahs, () => {
  it("returns every surah for an empty query", () => {
    expect(filterSurahs(surahs, "  ")).toBe(surahs);
  });

  it("matches names without hyphens or apostrophes", () => {
    expect(filterSurahs(surahs, "fatiha").map((s) => s.number)).toStrictEqual([
      1,
    ]);
    expect(
      filterSurahs(surahs, "ali imran").map((s) => s.number)
    ).toStrictEqual([3]);
  });

  it("matches numbers by their start", () => {
    expect(filterSurahs(surahs, "5").map((s) => s.number)).toStrictEqual([55]);
    expect(filterSurahs(surahs, "2").map((s) => s.number)).toStrictEqual([2]);
  });

  it("returns nothing when no surah matches", () => {
    expect(filterSurahs(surahs, "zzz")).toStrictEqual([]);
  });
});

describe(contentsSections, () => {
  const themes: Theme[] = [
    { ayahFrom: 1, ayahTo: 55, id: 1, surah: 55, theme: "Blessings" },
    { ayahFrom: 1, ayahTo: 55, id: 2, surah: 55, theme: "Blessings" },
  ];

  it("covers untitled stretches with an empty title", () => {
    expect(contentsSections(themes, surahs[3])).toStrictEqual([
      { from: 1, theme: "Blessings", to: 55 },
      { from: 56, theme: "", to: 78 },
    ]);
  });

  it("gives one whole-surah section when the source has none", () => {
    expect(contentsSections(themes, surahs[0])).toStrictEqual([
      { from: 1, theme: "", to: 7 },
    ]);
  });
});
