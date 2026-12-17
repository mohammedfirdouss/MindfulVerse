import { describe, expect, it } from "vitest";

import {
  buildJournalText,
  exportHeading,
  exportView,
  formatDate,
  surahJournalSections,
  toSections,
} from "./journalExport";
import type { ExportInput, ExportItem } from "./journalExport";
import { groupEntries } from "./journalGroups";
import type { SurahJournal } from "./surahJournal";
import { TRANSLATION_CREDIT } from "./translation";
import type { JournalEntry } from "./types";

const plain = (
  id: string,
  kind: NonNullable<JournalEntry["context"]>["kind"],
  ref: string,
  createdAt = 1000
): JournalEntry => ({
  body: `body ${id}`,
  context: { kind, ref },
  createdAt,
  id,
  prompt: `prompt ${id}`,
});

const surahVerses = new Map([
  ["94:5", { arabic: "ar5", translation: "tr5" }],
  ["94:6", { arabic: "ar6", translation: "tr6" }],
]);

const full: SurahJournal = {
  also: [plain("c", "checkin", "94:1")],
  intention: plain("i", "intention", "94"),
  isEmpty: false,
  reflections: [],
  verses: [
    {
      ayah: 5,
      items: [
        {
          entry: plain("t1", "tadabbur", "94:5"),
          followUps: [
            plain("f1", "followup", "t1"),
            plain("f1b", "followup", "t1"),
          ],
          parts: null,
        },
        { entry: plain("t2", "tadabbur", "94:5"), followUps: [], parts: null },
      ],
      verseKey: "94:5",
    },
    {
      ayah: 6,
      items: [
        { entry: plain("t3", "tadabbur", "94:6"), followUps: [], parts: null },
      ],
      verseKey: "94:6",
    },
  ],
};

describe(surahJournalSections, () => {
  it("orders intention, verse by verse, then also written on", () => {
    const sections = surahJournalSections(full, "Ash-Sharh", surahVerses);
    expect(sections.map((s) => s.title)).toStrictEqual([
      "My intention",
      "Verse by verse",
      "Also written on Ash-Sharh",
    ]);
  });

  it("puts a follow-up right after its entry", () => {
    const [, verseSection] = surahJournalSections(
      full,
      "Ash-Sharh",
      surahVerses
    );
    expect(verseSection.items.map((i) => i.entry.id)).toStrictEqual([
      "t1",
      "f1",
      "f1b",
      "t2",
      "t3",
    ]);
  });

  it("labels verse items with the surah, ref and verse text", () => {
    const [, verseSection] = surahJournalSections(
      full,
      "Ash-Sharh",
      surahVerses
    );
    expect(verseSection.items[0]).toMatchObject({
      arabic: "ar5",
      translation: "tr5",
      verseLabel: "Ash-Sharh 94:5",
    });
    expect(verseSection.items[1].verseLabel).toBeUndefined();
    expect(verseSection.items[4].verseLabel).toBe("Ash-Sharh 94:6");
  });

  it("gives verse text only to the first item of each verse", () => {
    const [, verseSection] = surahJournalSections(
      full,
      "Ash-Sharh",
      surahVerses
    );
    const t2 = verseSection.items.find((i) => i.entry.id === "t2");
    expect(t2?.verseLabel).toBe("Ash-Sharh 94:5");
    expect(t2?.arabic).toBeUndefined();
    expect(t2?.translation).toBeUndefined();
    const t3 = verseSection.items.find((i) => i.entry.id === "t3");
    expect(t3?.arabic).toBe("ar6");
  });

  it("omits empty parts", () => {
    const sections = surahJournalSections(
      { ...full, also: [], intention: null },
      "Ash-Sharh",
      surahVerses
    );
    expect(sections.map((s) => s.title)).toStrictEqual(["Verse by verse"]);
    expect(
      surahJournalSections(
        {
          also: [],
          intention: null,
          isEmpty: true,
          reflections: [],
          verses: [],
        },
        "Ash-Sharh",
        surahVerses
      )
    ).toStrictEqual([]);
  });
});

const day = (d: number, h = 9) => new Date(2026, 9, d, h, 30).getTime();

const tadabbur = (id: string, body: string, d: number): JournalEntry => ({
  body,
  context: { kind: "tadabbur", ref: "18:104" },
  createdAt: day(d),
  id,
  prompt: "Tadabbur on 18:104",
});

const item = (body: string, translation?: string): ExportItem => ({
  arabic: "ar",
  entry: tadabbur("a", body, 1),
  translation,
  verseLabel: "Al-Kahf 18:104",
});

const inSections = (entries: JournalEntry[]): ExportInput => ({
  sections: toSections(
    groupEntries(entries),
    (g) => (g.surah === 18 ? "Al-Kahf" : "Other reflections"),
    new Map([[18, "Al-Kahf"]]),
    new Map([["18:104", { arabic: "ar", translation: "Their efforts" }]])
  ),
});

describe(exportView, () => {
  it("puts the words first, with no repeated label or prompt", () => {
    const view = exportView(item("Feeling: Hopeful. It stayed."));
    expect(view.prompt).toBe("");
    expect(view.feelings).toStrictEqual(["Hopeful"]);
    expect(view.words.map((w) => w.text)).toStrictEqual(["It stayed."]);
    expect(view.verseFirst).toBeFalsy();
  });

  it("leads with the verse when there are only feelings", () => {
    expect(exportView(item("Feeling: Hopeful.")).verseFirst).toBeTruthy();
  });

  it("never doubles a verse's own quote marks", () => {
    const quoted = (t: string) => exportView(item("x", t)).verse?.translation;
    expect(quoted("“Enter.”")).toBe("“Enter.”");
    expect(quoted("He said, “Enter.")).toBe("He said, “Enter.”");
    expect(quoted("No quotes here.")).toBe("No quotes here.");
  });
});

describe(exportHeading, () => {
  it("names the surah and date of a single reflection once", () => {
    const heading = exportHeading(inSections([tadabbur("a", "x", 1)]), "en-GB");
    expect(heading).toStrictEqual({
      itemDates: false,
      sectionTitles: false,
      subtitle: "Al-Kahf, 1 October 2026",
      title: "Your reflections",
    });
  });

  it("gives the count and dates for several", () => {
    const free: JournalEntry = {
      body: "Free",
      context: { kind: "free" },
      createdAt: day(4),
      id: "f",
      prompt: "",
    };
    const heading = exportHeading(
      inSections([tadabbur("a", "x", 1), free]),
      "en-GB"
    );
    expect(heading.subtitle).toBe(
      "2 reflections, 1 October 2026 to 4 October 2026"
    );
    expect(heading.sectionTitles).toBeTruthy();
    expect(heading.itemDates).toBeTruthy();
  });

  it("copes with an empty journal", () => {
    expect(exportHeading({ sections: [] }).subtitle).toBe("0 reflections");
  });
});

describe(buildJournalText, () => {
  it("writes the words, then the verse, then the credit", () => {
    const text = buildJournalText(
      inSections([tadabbur("a", "Feeling: Moved. Why?\n\nTakeaway: Check.", 1)])
    );
    expect(text).toContain(
      [
        formatDate(day(1)),
        "Why?",
        "Takeaway: Check.",
        "Feeling: Moved",
        "ar\nTheir efforts\nAl-Kahf 18:104",
      ].join("\n\n")
    );
    expect(text.endsWith(`\n\n${TRANSLATION_CREDIT}\n`)).toBeTruthy();
  });

  it("uses the document's own title", () => {
    const text = buildJournalText({ sections: [], title: "My tadabbur on X" });
    expect(text.split("\n")[0]).toBe("MindfulVerse | My tadabbur on X");
  });
});
