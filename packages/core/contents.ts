// The reader's Contents ("Go to"): surahs on one side, the chosen surah's
// sections on the other. Shared by web and Android so both match and filter
// the same way.
import { coveredPassages, surahPassages } from "./circlePortion";
import type { Passage } from "./circlePortion";
import type { SurahMeta, Theme } from "./types";

const MARKS = /\p{M}/gu;
const NOT_LETTER_OR_DIGIT = /[^\p{L}\p{N}]/gu;

/** Lowercase, no diacritics or punctuation: "Al-Fatiha" matches "fatiha". */
export function foldName(s: string): string {
  return s
    .normalize("NFD")
    .replaceAll(MARKS, "")
    .replaceAll(NOT_LETTER_OR_DIGIT, "")
    .toLowerCase();
}

/** Surahs whose number starts with, or whose name contains, the query. */
export function filterSurahs(surahs: SurahMeta[], query: string): SurahMeta[] {
  const q = foldName(query.trim());
  if (!q) {
    return surahs;
  }
  return surahs.filter(
    (s) => String(s.number).startsWith(q) || foldName(s.name).includes(q)
  );
}

/** Every passage of a surah, untitled stretches included; one whole-surah
 *  section when the source gives it no passages. */
export function contentsSections(themes: Theme[], surah: SurahMeta): Passage[] {
  const own = surahPassages(themes, surah.number);
  return own.length > 0
    ? coveredPassages(own, surah.ayahCount)
    : [{ from: 1, theme: "", to: surah.ayahCount }];
}
