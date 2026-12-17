// What a journal download holds and in what order, the same for web and
// Android, PDF and plain text. Each app only draws it or saves it.
import type { JournalGroup } from "./journalGroups";
import { shownPrompt, viewReflection } from "./reflectionView";
import type { ReflectionWords } from "./reflectionView";
import { withWholeQuotes } from "./shareText";
import type { SurahJournal } from "./surahJournal";
import { TRANSLATION_CREDIT } from "./translation";
import type { JournalEntry } from "./types";

export interface ExportItem {
  entry: JournalEntry;
  /** "Al-Baqarah 2:255" when the entry was written about a verse. */
  verseLabel?: string;
  translation?: string;
  arabic?: string;
}

export interface ExportSection {
  title: string;
  items: ExportItem[];
}

export interface ExportInput {
  sections: ExportSection[];
  /** Heading for the document; defaults to "Your reflections". */
  title?: string;
}

type VerseTexts = Map<string, { arabic: string; translation: string }>;

export const VERSE_KEY_RE = /^\d{1,3}:\d{1,3}$/u;

/** Shape grouped entries for export; verse text is looked up by the caller. */
export function toSections(
  groups: JournalGroup[],
  titleFor: (g: JournalGroup) => string,
  surahNames: Map<number, string>,
  verses: VerseTexts
): ExportSection[] {
  return groups.map((g) => ({
    items: g.entries.map((entry) => {
      const ref = entry.context?.ref;
      if (!ref || !VERSE_KEY_RE.test(ref)) {
        return { entry };
      }
      const name = surahNames.get(Number(ref.split(":")[0])) ?? "Qur’an";
      const verse = verses.get(ref);
      return {
        arabic: verse?.arabic,
        entry,
        translation: verse?.translation,
        verseLabel: `${name} ${ref}`,
      };
    }),
    title: titleFor(g),
  }));
}

/** The surah page as export sections, in page order: intention, the whole
 *  surah, verse by verse (each entry followed by its follow-ups), then the
 *  rest. */
export function surahJournalSections(
  page: SurahJournal,
  surahName: string,
  verses: VerseTexts
): ExportSection[] {
  const sections: ExportSection[] = [];
  if (page.intention) {
    sections.push({
      items: [{ entry: page.intention }],
      title: "My intention",
    });
  }
  if (page.reflections.length > 0) {
    sections.push({
      items: page.reflections.flatMap(({ entry, followUps }) =>
        [entry, ...followUps].map((e) => ({ entry: e }))
      ),
      title: "On the whole surah",
    });
  }
  const verseItems: ExportItem[] = [];
  for (const verse of page.verses) {
    const text = verses.get(verse.verseKey);
    for (const [i, { entry, followUps }] of verse.items.entries()) {
      // Verse text once per verse, like the page.
      verseItems.push(
        {
          arabic: i === 0 ? text?.arabic : undefined,
          entry,
          translation: i === 0 ? text?.translation : undefined,
          verseLabel: `${surahName} ${verse.verseKey}`,
        },
        ...followUps.map((e) => ({ entry: e }))
      );
    }
  }
  if (verseItems.length > 0) {
    sections.push({ items: verseItems, title: "Verse by verse" });
  }
  if (page.also.length > 0) {
    sections.push({
      items: page.also.map((entry) => ({
        entry,
        verseLabel: entry.context?.ref && `${surahName} ${entry.context.ref}`,
      })),
      title: `Also written on ${surahName}`,
    });
  }
  return sections;
}

export function formatDate(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    dateStyle: "long",
    timeStyle: "short",
  });
}

export function formatDay(ms: number, locale?: string): string {
  return new Date(ms).toLocaleDateString(locale, { dateStyle: "long" });
}

export function hasTranslations(input: ExportInput): boolean {
  return input.sections.some((s) => s.items.some((i) => i.translation));
}

export interface ExportHeading {
  title: string;
  /** "Al-Kahf, 17 December 2026", or the count and dates for several. */
  subtitle: string;
  /** False when the subtitle already names the only section. */
  sectionTitles: boolean;
  /** False when the subtitle already dates the only reflection. */
  itemDates: boolean;
}

export function exportHeading(
  input: ExportInput,
  locale?: string
): ExportHeading {
  const times = input.sections.flatMap((s) =>
    s.items.map((i) => i.entry.createdAt)
  );
  const onlySection =
    !input.title && input.sections.length === 1 ? input.sections[0] : undefined;
  const subtitle: string[] = onlySection ? [onlySection.title] : [];
  if (times.length !== 1) {
    subtitle.push(`${times.length} reflections`);
  }
  if (times.length > 0) {
    const first = formatDay(Math.min(...times), locale);
    const last = formatDay(Math.max(...times), locale);
    subtitle.push(first === last ? first : `${first} to ${last}`);
  }
  return {
    itemDates: times.length !== 1,
    sectionTitles: !onlySection,
    subtitle: subtitle.join(", "),
    title: input.title ?? "Your reflections",
  };
}

export interface ExportView {
  prompt: string;
  words: ReflectionWords[];
  feelings: string[];
  verse: { arabic?: string; translation?: string; label: string } | null;
  /** With no words of the person's own, the verse leads. */
  verseFirst: boolean;
}

export function exportView(item: ExportItem): ExportView {
  const { feelings, words } = viewReflection(item.entry.body);
  const written = words.filter((w) => w.text.trim());
  return {
    feelings,
    prompt: shownPrompt(item.entry),
    verse: item.verseLabel
      ? {
          arabic: item.arabic,
          label: item.verseLabel,
          translation: item.translation && withWholeQuotes(item.translation),
        }
      : null,
    verseFirst: written.length === 0,
    words: written,
  };
}

function itemText(item: ExportItem): string {
  const { feelings, prompt, verse, verseFirst, words } = exportView(item);
  const own = words.map((w) => (w.label ? `${w.label}: ${w.text}` : w.text));
  if (feelings.length > 0) {
    own.push(`Feeling: ${feelings.join(", ")}`);
  }
  const reflection = [prompt, own.join("\n\n")].filter(Boolean).join("\n");
  const quoted = verse
    ? [verse.arabic, verse.translation, verse.label].filter(Boolean).join("\n")
    : "";
  return [
    formatDate(item.entry.createdAt),
    ...(verseFirst ? [quoted, reflection] : [reflection, quoted]),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Plain prose: headings on their own line, blank lines between, no markup. */
export function buildJournalText(input: ExportInput): string {
  const { sectionTitles, subtitle, title } = exportHeading(input);
  const out = [`MindfulVerse | ${title}`, subtitle];
  for (const section of input.sections) {
    if (sectionTitles) {
      out.push("", "", section.title);
    }
    for (const item of section.items) {
      out.push("", "", itemText(item));
    }
  }
  if (hasTranslations(input)) {
    out.push("", "", TRANSLATION_CREDIT);
  }
  return `${out.join("\n")}\n`;
}
