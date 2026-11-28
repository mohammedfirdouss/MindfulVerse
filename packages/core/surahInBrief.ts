// "The surah in brief": the whole surah in one read, grouped by its titled
// passages, each with Al-Mukhtasar's short explanation of its verses. Every
// word is the sources' own; this only arranges them.
import { briefFor } from "./brief";
import { coveredPassages } from "./circlePortion";
import type { Passage } from "./circlePortion";
import type { SurahBrief } from "./types";

export const IN_BRIEF_HEADING = "The surah in brief";
export const IN_BRIEF_LEAD =
  "The whole surah in short explanations, passage by passage. Open the parts you want.";
export const PASSAGE_CREDIT =
  "Passage titles: Ayah Theme, from the Quranic Universal Library (QUL) by Tarteel.";

export interface BriefExplanation {
  /** The verses this explanation covers. */
  from: number;
  to: number;
  paragraphs: string[];
}

export interface BriefPassage extends Passage {
  explanations: BriefExplanation[];
}

/** The surah's passages (every verse covered, untitled stretches kept with
 *  an empty theme), each with the explanations of its verses in order. An
 *  explanation shared across verses is shown once, in the passage where it
 *  starts. Passages with no explanation at all are dropped. */
export function surahInBrief(
  passages: Passage[],
  brief: SurahBrief | undefined,
  ayahCount: number
): BriefPassage[] {
  const covered =
    passages.length > 0
      ? coveredPassages(passages, ayahCount)
      : [{ from: 1, theme: "", to: ayahCount }];
  const out: BriefPassage[] = [];
  const seen = new Set<number>();
  for (const p of covered) {
    const explanations: BriefExplanation[] = [];
    for (let ayah = p.from; ayah <= p.to; ayah += 1) {
      const b = briefFor(brief, ayah);
      if (!b) {
        continue;
      }
      const last = explanations.at(-1);
      if (last && last.from === b.from) {
        last.to = ayah;
      } else if (!seen.has(b.from)) {
        seen.add(b.from);
        explanations.push({ from: b.from, paragraphs: b.paragraphs, to: ayah });
      }
    }
    if (explanations.length > 0) {
      out.push({ ...p, explanations });
    }
  }
  return out;
}

/** "Verse 3" or "Verses 3 to 5", for one explanation. */
export function explanationRange(e: BriefExplanation): string {
  return e.from === e.to ? `Verse ${e.from}` : `Verses ${e.from} to ${e.to}`;
}
