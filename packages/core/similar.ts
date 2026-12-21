// "Similar wording" in the Deeper look on a verse: other verses worded almost
// the same, from QUL's matching ayahs, with the words they share marked.
import type { VerseKey } from "./types";

/** A word range, 1-based and inclusive, counting words only. */
export type WordRange = [from: number, to: number];

/** similar.json: each verse's matches, best first. */
export type SimilarVerses = Record<VerseKey, [VerseKey, WordRange[]][]>;

export interface SimilarMatch {
  verseKey: VerseKey;
  shared: WordRange[];
}

/** A match list shows this many at first; the rest open with "Show all". */
export const SIMILAR_SHOWN = 3;

export const SIMILAR_HEADING = "Similar wording";
export const SIMILAR_CREDIT =
  "Matches from the Quranic Universal Library. The words they share are marked.";

// Marks that sit between words in the Arabic text and are not words.
const NOT_A_WORD = new Set(["۞"]);

/** The verses worded like `verseKey`, best match first. */
export function similarTo(
  data: SimilarVerses,
  verseKey: VerseKey
): SimilarMatch[] {
  return (data[verseKey] ?? [])
    .filter(([key]) => key !== verseKey)
    .map(([key, shared]) => ({ shared, verseKey: key }));
}

/** How many words markShared counts in the Arabic. */
export const countWords = (arabic: string): number =>
  arabic.split(/\s+/u).filter((t) => t !== "" && !NOT_A_WORD.has(t)).length;

export interface ArabicPart {
  text: string;
  shared: boolean;
}

/** The Arabic split into runs of shared and other words, so it reads
 *  exactly as before when joined. A space between two shared words is
 *  shared too, so a shared phrase is one run. */
export function markShared(arabic: string, shared: WordRange[]): ArabicPart[] {
  const tokens = arabic.split(/(\s+)/u).filter((t) => t !== "");
  const isSpace = (t: string) => /^\s+$/u.test(t);
  let word = 0;
  const flags = tokens.map((t) => {
    if (isSpace(t) || NOT_A_WORD.has(t)) {
      return false;
    }
    word += 1;
    const n = word;
    return shared.some(([from, to]) => n >= from && n <= to);
  });
  const parts: ArabicPart[] = [];
  for (const [i, text] of tokens.entries()) {
    const flag = isSpace(text)
      ? (flags[i - 1] ?? false) && (flags[i + 1] ?? false)
      : (flags[i] ?? false);
    const last = parts.at(-1);
    if (last && last.shared === flag) {
      last.text += text;
    } else {
      parts.push({ shared: flag, text });
    }
  }
  return parts;
}

/** "Show all 12 verses". */
export function similarShowAll(count: number): string {
  return `Show all ${count} verses`;
}
