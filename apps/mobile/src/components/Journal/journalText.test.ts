import { groupEntries } from "@mindfulverse/core/journalGroups";
import type { JournalEntry } from "@mindfulverse/core/types";
import { describe, expect, it } from "vitest";

import { entryVerseKey, exportVerseKeys, groupTitle } from "./journalText";

const day = (d: number, h = 9) => new Date(2026, 9, d, h, 30).getTime();

const entries: JournalEntry[] = [
  {
    body: "Ease is near.",
    context: { kind: "checkin", ref: "94:5" },
    createdAt: day(1),
    id: "a",
    prompt: "What stays with you from this verse?",
  },
  {
    body: "On the Throne verse.",
    context: { kind: "tadabbur", ref: "2:255" },
    createdAt: day(3),
    id: "b",
    prompt: "Reflect",
  },
  {
    body: "Free writing.",
    context: { kind: "free" },
    createdAt: day(4),
    id: "c",
    prompt: "",
  },
  {
    body: "From a session.",
    context: { kind: "session", ref: "s1" },
    createdAt: day(5),
    id: "d",
    prompt: "Session prompt",
  },
  {
    body: "Unknown verse text.",
    context: { kind: "checkin", ref: "94:6" },
    createdAt: day(5, 11),
    id: "e",
    prompt: "Again",
  },
];

const surahNames = new Map([
  [94, "Ash-Sharh"],
  [2, "Al-Baqarah"],
]);
const sessionTitles = new Map([["s1", "On patience"]]);
describe("journalText", () => {
  it("titles groups like web", () => {
    const titles = groupEntries(entries).map((g) =>
      groupTitle(g, surahNames, sessionTitles)
    );
    expect(titles).toStrictEqual([
      "Ash-Sharh",
      "On patience",
      "Other reflections",
      "Al-Baqarah",
    ]);
    expect(
      groupTitle(
        { entries: [], key: "surah:7", latest: 0, surah: 7 },
        surahNames,
        sessionTitles
      )
    ).toBe("Surah 7");
  });

  it("finds verse refs only on check-in and tadabbur entries", () => {
    expect(entries.map(entryVerseKey)).toStrictEqual([
      "94:5",
      "2:255",
      null,
      null,
      "94:6",
    ]);
    expect(exportVerseKeys(entries)).toStrictEqual(["94:5", "2:255", "94:6"]);
  });
});
