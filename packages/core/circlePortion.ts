// A circle's weekly portion: which verses everyone reads this week, built from
// the surah's passages (the theme ranges in data/themes.json), so "next week"
// is always a natural place to stop.
import { PROMPTS } from "./reflectionPrompts";
import type { Theme } from "./types";

export interface Passage {
  from: number;
  to: number;
  /** The passage's theme, as written in the source. */
  theme: string;
}

export interface PortionLike {
  surah: number;
  verse: number | null;
  verseEnd: number | null;
}

/** The surah's passages in order, each range once. */
export function surahPassages(themes: Theme[], surah: number): Passage[] {
  const seen = new Set<string>();
  const out: Passage[] = [];
  for (const t of themes) {
    if (t.surah !== surah) {
      continue;
    }
    const key = `${t.ayahFrom}-${t.ayahTo}`;
    if (!seen.has(key) && t.ayahFrom <= t.ayahTo) {
      seen.add(key);
      out.push({ from: t.ayahFrom, theme: t.theme, to: t.ayahTo });
    }
  }
  return out.sort((a, b) => a.from - b.from);
}

/** The surah's passages with every verse accounted for: a stretch the source
 *  gives no passage (55:56 to 78, for one) becomes a passage with an empty
 *  theme, so no title is ever shown over verses it does not cover. */
export function coveredPassages(
  passages: Passage[],
  ayahCount: number
): Passage[] {
  const out: Passage[] = [];
  let next = 1;
  for (const p of passages) {
    if (p.from > next) {
      out.push({ from: next, theme: "", to: p.from - 1 });
    }
    out.push(p);
    next = Math.max(next, p.to + 1);
  }
  if (passages.length > 0 && next <= ayahCount) {
    out.push({ from: next, theme: "", to: ayahCount });
  }
  return out;
}

/** "verses 7 to 12", "verse 7", or null for the whole surah. */
export function portionLabel(p: PortionLike): string | null {
  if (p.verse === null) {
    return null;
  }
  return p.verseEnd === null || p.verseEnd === p.verse
    ? `verse ${p.verse}`
    : `verses ${p.verse} to ${p.verseEnd}`;
}

/** "67:1" to "67:10": the verse keys of this week's portion, for its
 *  commentary. Empty for a whole-surah circle. */
export function portionVerseKeys(p: PortionLike): string[] {
  const { surah, verse, verseEnd } = p;
  if (verse === null) {
    return [];
  }
  const end = Math.max(verse, verseEnd ?? verse);
  return Array.from(
    { length: end - verse + 1 },
    (_, i) => `${surah}:${verse + i}`
  );
}

/** The passage that matches the portion exactly, if any. */
export function currentPassage(
  passages: Passage[],
  p: PortionLike
): Passage | null {
  return (
    passages.find(
      (x) => x.from === p.verse && x.to === (p.verseEnd ?? p.verse)
    ) ?? null
  );
}

/** Next week's verses: they always start right after this week's, so no
 *  verse is skipped. That's the next passage when one starts there; the rest
 *  of a passage the portion stopped inside; or, where the passage data has a
 *  gap, the verses up to the next passage (or the end of the surah), with no
 *  theme. Null at the end of the surah or for a whole-surah circle. */
export function nextPassage(
  passages: Passage[],
  p: PortionLike,
  verseCount?: number
): Passage | null {
  if (p.verse === null) {
    return null;
  }
  const start = (p.verseEnd ?? p.verse) + 1;
  const within = passages.find((x) => x.from <= start && x.to >= start);
  if (within) {
    return within.from === start ? within : { ...within, from: start };
  }
  const after = passages.find((x) => x.from > start);
  const end = after ? after.from - 1 : verseCount;
  if (end === undefined || end < start) {
    return after ?? null;
  }
  return { from: start, theme: "", to: end };
}

/** True once a circle's portion reaches the surah's last verse, so "Next
 *  week's verses" gives way to "You've finished the surah". False for a
 *  whole-surah circle or while the verse count is unknown. */
export function surahFinished(p: PortionLike, verseCount?: number): boolean {
  return (
    p.verse !== null &&
    verseCount !== undefined &&
    (p.verseEnd ?? p.verse) >= verseCount
  );
}

/** The surah page's first three reflection questions (feeling, reminder,
 *  takeaway), for talking it through together. Written by people, never
 *  generated. */
export const DISCUSSION_QUESTIONS = [
  PROMPTS.feeling,
  PROMPTS.reminder,
  PROMPTS.takeaway,
] as const;
