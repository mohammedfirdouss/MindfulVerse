import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { quoteParts } from "./saadiRuns";
import type { SaadiRun, SurahSaadi } from "./types";

const SAADI = path.join(
  import.meta.dirname,
  "../../apps/web/public/data/tafsir-saadi"
);

// Letters that set a paragraph's direction. The tatweel (U+0640) counts as
// Arabic, as it does for Android's bidi.
const ARABIC = /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F]/u;
const LATIN = /[A-Za-z\u00C0-\u024F]/u;

function firstStrong(text: string): "rtl" | "ltr" | null {
  for (const ch of text) {
    if (ARABIC.test(ch)) {
      return "rtl";
    }
    if (LATIN.test(ch)) {
      return "ltr";
    }
  }
  return null;
}

const runText = (run: SaadiRun) => (typeof run === "string" ? run : run[0]);

describe(quoteParts, () => {
  it("marks verse numbers, single or a range", () => {
    expect(quoteParts("{156}")).toStrictEqual([
      { text: "{156}", verses: true },
    ]);
    expect(quoteParts("{43 ـ 50}")).toStrictEqual([
      { text: "{43 ـ 50}", verses: true },
    ]);
  });

  it("keeps a quote a quote", () => {
    expect(quoteParts("{الذين إذا أصابتهم مصيبة}")).toStrictEqual([
      { text: "{الذين إذا أصابتهم مصيبة}", verses: false },
    ]);
  });

  it("splits a verse number that touches a quote, keeping every letter", () => {
    const joined = "{156}{الذين إذا أصابتهم مصيبة}";
    const parts = quoteParts(joined);
    expect(parts).toStrictEqual([
      { text: "{156}", verses: true },
      { text: "{الذين إذا أصابتهم مصيبة}", verses: false },
    ]);
    expect(parts.map((p) => p.text).join("")).toBe(joined);
  });
});

describe("as-Sa'di's data", () => {
  const paragraphs = fs.readdirSync(SAADI).flatMap((file) => {
    const surah = JSON.parse(
      fs.readFileSync(path.join(SAADI, file), "utf-8")
    ) as SurahSaadi;
    return Object.values(surah).flatMap((e) => [...(e.intro ?? []), ...e.text]);
  });

  // SaadiText adds no right-to-left mark on Android: it relies on this.
  it("opens every paragraph with an Arabic letter before any Latin one", () => {
    const ltr = paragraphs
      .map((runs) => runs.map(runText).join(""))
      .filter((text) => firstStrong(text) === "ltr");
    expect(ltr).toStrictEqual([]);
  });
});
