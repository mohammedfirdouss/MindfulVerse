import { describe, expect, it } from "vitest";

import { groupEntries } from "./journalGroups";
import { surahJournal } from "./surahJournal";
import {
  EMPTY_SURAH_REFLECTION,
  hasSurahReflection,
  passageLine,
  passageRange,
  surahReflectionBody,
  surahReflectionEntry,
} from "./surahReflection";
import { parseTadabburBody } from "./tadabburBody";
import type { JournalEntry } from "./types";

const passages = [
  { from: 1, theme: "The believers", to: 5 },
  { from: 6, theme: "", to: 7 },
];

describe("surah reflection", () => {
  it("is empty until something is chosen or written", () => {
    expect(hasSurahReflection(EMPTY_SURAH_REFLECTION)).toBeFalsy();
    expect(
      hasSurahReflection({ ...EMPTY_SURAH_REFLECTION, passage: "1-5" })
    ).toBeTruthy();
    expect(
      hasSurahReflection({ ...EMPTY_SURAH_REFLECTION, more: "  " })
    ).toBeFalsy();
  });

  it("writes the chosen passage, why, and anything else as labelled parts", () => {
    const body = surahReflectionBody(
      { more: "Patience.", passage: "1-5", why: "It named me." },
      passages
    );
    expect(parseTadabburBody(body)).toStrictEqual({
      connected: "Verses 1 to 5: The believers",
      reflection: "Patience.",
      why: "It named me.",
    });
  });

  it("keeps the words when the passages couldn't load", () => {
    const body = surahReflectionBody(
      { more: "", passage: "1-5", why: "It named me." },
      []
    );
    expect(parseTadabburBody(body)).toMatchObject({
      connected: "Verses 1 to 5",
      why: "It named me.",
    });
  });

  it("drops why when no passage is chosen", () => {
    const d = { more: "", passage: "", why: "orphan" };
    expect(hasSurahReflection(d)).toBeFalsy();
    expect(surahReflectionBody(d, passages)).toBe("");
  });

  it("names an untitled passage by its range only", () => {
    expect(passageLine(passages[1])).toBe("Verses 6 to 7");
  });

  it("names one verse or a span of verses", () => {
    expect(passageRange({ from: 7, theme: "", to: 7 })).toBe("Verse 7");
    expect(passageRange({ from: 7, theme: "", to: 12 })).toBe("Verses 7 to 12");
  });

  it("files under the surah on its page and in the journal", () => {
    const e: JournalEntry = {
      createdAt: 1,
      id: "a",
      ...surahReflectionEntry(
        23,
        { ...EMPTY_SURAH_REFLECTION, more: "Hi" },
        passages
      ),
    };
    const page = surahJournal([e], 23);
    expect(page.isEmpty).toBeFalsy();
    expect(page.reflections.map((r) => r.entry.id)).toStrictEqual(["a"]);
    expect(surahJournal([e], 24).reflections).toStrictEqual([]);
    expect(groupEntries([e])[0]).toMatchObject({ key: "surah:23", surah: 23 });
  });
});
