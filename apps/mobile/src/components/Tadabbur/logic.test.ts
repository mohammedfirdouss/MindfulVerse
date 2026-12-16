import {
  EMPTY_REFLECTION,
  PROMPTS,
} from "@mindfulverse/core/reflectionPrompts";
import { describe, expect, it } from "vitest";

import {
  commentaryToggleLabel,
  composeReflection,
  coveringFromIndex,
  deepLinkPhase,
  parseSurahParam,
  resumeAyahFor,
  verseCount,
  QUESTIONS,
  questionStepLabel,
} from "./logic";

const EMPTY = EMPTY_REFLECTION;

describe(coveringFromIndex, () => {
  const idx = [1, 4, 8];

  it("finds the entry at or before the ayah", () => {
    expect(coveringFromIndex(idx, 1)).toBe(1);
    expect(coveringFromIndex(idx, 3)).toBe(1);
    expect(coveringFromIndex(idx, 4)).toBe(4);
    expect(coveringFromIndex(idx, 200)).toBe(8);
  });

  it("is null before the first entry or with no index", () => {
    expect(coveringFromIndex([5], 2)).toBeNull();
    expect(coveringFromIndex([], 2)).toBeNull();
  });
});

describe("deepLinkPhase (?v=)", () => {
  it("maps a valid verse to its 0-based phase", () => {
    expect(deepLinkPhase("1", 7)).toBe(0);
    expect(deepLinkPhase("7", 7)).toBe(6);
    expect(deepLinkPhase(["3", "5"], 7)).toBe(2);
  });

  it("ignores absent, empty, out-of-range and non-integer values", () => {
    expect(deepLinkPhase(undefined, 7)).toBeNull();
    expect(deepLinkPhase("", 7)).toBeNull();
    expect(deepLinkPhase("0", 7)).toBeNull();
    expect(deepLinkPhase("8", 7)).toBeNull();
    expect(deepLinkPhase("2.5", 7)).toBeNull();
    expect(deepLinkPhase("abc", 7)).toBeNull();
    expect(deepLinkPhase("3", 0)).toBeNull();
  });
});

describe(parseSurahParam, () => {
  it("accepts 1..114 only", () => {
    expect(parseSurahParam("1")).toBe(1);
    expect(parseSurahParam("114")).toBe(114);
    expect(parseSurahParam("0")).toBeNull();
    expect(parseSurahParam("115")).toBeNull();
    expect(parseSurahParam("x")).toBeNull();
    expect(parseSurahParam(undefined)).toBeNull();
  });
});

describe(resumeAyahFor, () => {
  it("offers a saved point inside the surah", () => {
    expect(resumeAyahFor({ ayah: 3 }, 7)).toBe(3);
    expect(resumeAyahFor({ ayah: 8 }, 7)).toBeNull();
    expect(resumeAyahFor({ ayah: 0 }, 7)).toBeNull();
    expect(resumeAyahFor(undefined, 7)).toBeNull();
  });
});

describe("reflection drafts", () => {
  it("composes web's journal entry shape with the new labels", () => {
    expect(
      composeReflection("2:255", {
        ...EMPTY,
        action: "c",
        feelingNote: "calm",
        feelings: ["Hopeful", "Moved"],
        research: "asbab",
        takeaway: " a ",
      })
    ).toStrictEqual({
      body: "Feeling: Hopeful, Moved. calm\n\nTakeaway: a\n\nAction: c\n\nTo look into: asbab",
      context: { kind: "tadabbur", ref: "2:255" },
      prompt: "Tadabbur on 2:255",
    });
  });

  it("keeps a feelings-only reflection and nothing for an empty one", () => {
    expect(
      composeReflection("1:1", { ...EMPTY, feelings: ["Grateful"] })?.body
    ).toBe("Feeling: Grateful.");
    expect(composeReflection("2:255", EMPTY)).toBeNull();
    expect(
      composeReflection("2:255", { ...EMPTY, reminder: "  \n" })
    ).toBeNull();
  });
});

describe("text helpers", () => {
  it("labels counts and the commentary toggle", () => {
    expect(verseCount(1)).toBe("1 verse");
    expect(verseCount(7)).toBe("7 verses");
    const verse = (ayah: number) => ({
      arabic: "عربي",
      ayah,
      surah: 1,
      translation: "Text",
      verseKey: `1:${ayah}`,
    });
    expect(commentaryToggleLabel(true, [verse(1)])).toBe("Hide the commentary");
    expect(commentaryToggleLabel(false, [verse(3)])).toBe(
      "Read the commentary"
    );
    expect(commentaryToggleLabel(false, [verse(1), verse(2)])).toBe(
      "Read the tafsir of 2 ayat"
    );
  });
});

describe(questionStepLabel, () => {
  it("asks the four questions in order and names each step", () => {
    expect(QUESTIONS.map((q) => q.label)).toStrictEqual([
      PROMPTS.feeling,
      PROMPTS.reminder,
      PROMPTS.takeaway,
      PROMPTS.research,
    ]);
    expect(questionStepLabel(0)).toBe("Question 1 of 4");
    expect(questionStepLabel(3)).toBe("Question 4 of 4");
  });
});
