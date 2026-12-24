// How as-Sa'di's quoted runs are shown, the same on web and phone. The words
// are never changed: this only says how each part is styled.

// "{43 ـ 50}": the verses the next part explains, not a quote. Quotes have
// Arabic letters; the tatweel (U+0640) in "{43 ـ 50}" sits inside the letter
// range, so it is let through.
const VERSE_NUMBERS = /^\{[^\u0621-\u063F\u0641-\u064A]*\}$/u;

// Two quotes that touch: "{156}{الذين…}". scripts/saadi.mjs splits these in
// the data; a copy saved before that still has them joined.
const TOUCHING = /(?<=\})(?=\{)/u;

export interface QuotePart {
  text: string;
  /** "{156}" or "{43 ـ 50}" rather than a quote. */
  verses: boolean;
}

/** A quoted run as the parts to style. Joined, they are the run unchanged. */
export function quoteParts(quote: string): QuotePart[] {
  return quote
    .split(TOUCHING)
    .map((text) => ({ text, verses: VERSE_NUMBERS.test(text) }));
}
