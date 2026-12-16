// Lays out an Ibn Kathir entry for reading. The words are never changed: this
// only adds the breaks and spaces the source dataset lost.

// The entry opens with the verses it covers, each ending in its number, run
// together: `…deeds? (103)"Those whose…`. A number followed directly by text
// ends a verse.
const VERSE_END = /(\(\d{1,3}\))(?=[^\s.,;:)\]])/gu;

// A sentence that runs into the next: `…him said.However, he…`. An apostrophe
// after the full stop is left alone, since it may open a name ('Ali).
const RUN_ON = /([a-z][.?!]"?)(?=[A-Z])/gu;

// Some entries list the verses the other way, number first, each in its own
// brackets and run together: `(1. By Al-'Asr.)(2. Verily, man is in loss.)`.
const NUMBERED_VERSE_END = /\)(?=\(\d{1,3}\. )/gu;

// Two brackets that touch: `(with Him)(18)`, `(Malik)(of everything)`.
const TOUCHING_BRACKETS = /\)(?=\()/gu;

function splitVerses(opening: string): string[] {
  return opening.replaceAll(VERSE_END, "$1\n\n").split("\n\n");
}

function splitNumberedVerses(paragraph: string): string[] {
  return paragraph.replaceAll(NUMBERED_VERSE_END, ")\n\n").split("\n\n");
}

/** The entry as paragraphs: one per quoted verse, then the commentary. */
export function commentaryParagraphs(
  text: string | null | undefined
): string[] {
  const [opening = "", ...rest] = (text ?? "").split("\n\n");
  return [...splitVerses(opening), ...rest]
    .flatMap(splitNumberedVerses)
    .map((p) =>
      p.trim().replaceAll(RUN_ON, "$1 ").replaceAll(TOUCHING_BRACKETS, ") ")
    )
    .filter(Boolean);
}

const EXCERPT_CHARS = 700;

/** How many whole paragraphs open a long commentary: up to about `limit`
 *  characters, at least one, never cut mid-paragraph and never rewritten. */
export function excerptCount(
  paragraphs: readonly string[],
  limit: number = EXCERPT_CHARS
): number {
  let count = 0;
  let chars = 0;
  for (const p of paragraphs) {
    count += 1;
    chars += p.length;
    if (chars > limit) {
      break;
    }
  }
  return count;
}
