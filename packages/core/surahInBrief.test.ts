import { describe, expect, it } from "vitest";

import { explanationRange, surahInBrief } from "./surahInBrief";

const passages = [
  { from: 1, theme: "Opening", to: 3 },
  { from: 4, theme: "Second", to: 6 },
];

describe(surahInBrief, () => {
  it("groups each verse's explanation under its passage, word for word", () => {
    const brief = { "1": "One.", "2": "Two.\n\nMore.", "3": "Three." };
    const out = surahInBrief(passages, brief, 6);
    expect(out).toHaveLength(1);
    expect(out[0].theme).toBe("Opening");
    expect(out[0].explanations).toStrictEqual([
      { from: 1, paragraphs: ["One."], to: 1 },
      { from: 2, paragraphs: ["Two.", "More."], to: 2 },
      { from: 3, paragraphs: ["Three."], to: 3 },
    ]);
  });

  it("shows a shared explanation once, across the verses it covers", () => {
    const brief = { "1": "A.", "2": 1, "3": 1, "4": 1, "5": "B." };
    const out = surahInBrief(passages, brief, 6);
    expect(out[0].explanations).toStrictEqual([
      { from: 1, paragraphs: ["A."], to: 3 },
    ]);
    expect(out[1].explanations).toStrictEqual([
      { from: 5, paragraphs: ["B."], to: 5 },
    ]);
  });

  it("keeps verses the source gives no passage as an untitled passage", () => {
    const brief = { "7": "Seven." };
    const out = surahInBrief(passages, brief, 7);
    expect(out).toStrictEqual([
      {
        explanations: [{ from: 7, paragraphs: ["Seven."], to: 7 }],
        from: 7,
        theme: "",
        to: 7,
      },
    ]);
  });

  it("reads as one untitled passage when the surah has no passages", () => {
    const out = surahInBrief([], { "1": "X." }, 2);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ from: 1, theme: "", to: 2 });
  });

  it("is empty when there is no brief", () => {
    expect(surahInBrief(passages, undefined, 6)).toStrictEqual([]);
  });

  it("labels ranges", () => {
    expect(explanationRange({ from: 3, paragraphs: [], to: 3 })).toBe(
      "Verse 3"
    );
    expect(explanationRange({ from: 3, paragraphs: [], to: 5 })).toBe(
      "Verses 3 to 5"
    );
  });
});
