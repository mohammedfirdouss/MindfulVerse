import { surahJournal } from "@mindfulverse/core/surahJournal";
import type { JournalEntry } from "@mindfulverse/core/types";

export function currentIntention(
  entries: JournalEntry[],
  surah: number
): string | null {
  return surahJournal(entries, surah).intention?.body ?? null;
}

export function hasSurahPage(entries: JournalEntry[], surah: number): boolean {
  return !surahJournal(entries, surah).isEmpty;
}

/** What a surah's own journal page is called, in links and as its heading. */
export function surahPageLabel(name: string): string {
  return `Your page on ${name}`;
}

export function surahPageHref(surah: number): `/tadabbur/journal/${number}` {
  return `/tadabbur/journal/${surah}`;
}
