// Lays out an Ibn Kathir entry for reading. The words are never changed: this
// only adds the breaks and spaces the source dataset lost.

// The entry opens with the verses it covers, each ending in its number, run
// together: `…deeds? (103)"Those whose…`. A number followed directly by text
// ends a verse. Entry 12:54 has a no-break space between the two.
const VERSE_END = /(\(\d{1,3}\))(?=(?:\u00A0\s*)?[^\s.,;:)\]])/gu;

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

// Arabic letters (the tatweel and marks left out), and Latin ones. Plain
// ranges rather than \p{Script}, which older Hermes builds lack.
const ARABIC_LETTER =
  /[\u0621-\u063F\u0641-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFC]/gu;
const LATIN_LETTER = /[A-Za-z\u00C0-\u024F]/gu;

/** True when a paragraph is mostly Arabic, like a hadith or du'a quoted in
 *  Ibn Kathir's English, so it can be set right to left. */
export function isArabicParagraph(paragraph: string): boolean {
  const arabic = paragraph.match(ARABIC_LETTER)?.length ?? 0;
  const latin = paragraph.match(LATIN_LETTER)?.length ?? 0;
  return arabic > latin;
}
