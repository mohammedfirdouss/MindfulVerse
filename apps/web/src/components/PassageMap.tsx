// Shared wording for the surah's titled passages (the reader's contents).
import type { Passage } from "@mindfulverse/core/circlePortion";

/** "Verse 7" or "Verses 7 to 12". */
export function passageRange(p: Passage): string {
  return p.from === p.to ? `Verse ${p.from}` : `Verses ${p.from} to ${p.to}`;
}

export const PASSAGE_CREDIT =
  "Passage titles: Ayah Theme, from the Quranic Universal Library (QUL) by Tarteel.";
