export interface Span {
  top: number;
  bottom: number;
}

/** How far to scroll so the recitation stays in view: 0 to stay put.
 *  `band` is the part of the screen clear of the dock. A verse that fits is
 *  kept whole; a taller one follows the word being recited, set a third of
 *  the way down so the next lines show too. */
export function followScroll(
  verse: Span,
  word: Span | null,
  band: Span
): number {
  const room = band.bottom - band.top;
  const inside = (s: Span) => s.top >= band.top && s.bottom <= band.bottom;
  if (verse.bottom - verse.top <= room) {
    return inside(verse) ? 0 : verse.top - band.top;
  }
  if (word) {
    return inside(word) ? 0 : word.top - band.top - room / 3;
  }
  const overlaps = verse.top < band.bottom && verse.bottom > band.top;
  return overlaps ? 0 : verse.top - band.top;
}

/** Where part of a block of text likely sits, when only the block can be
 *  measured: words `from`..`to` (1-based) of `total`, as a share of its
 *  height, at least `line` tall. */
export function partOf(
  block: Span,
  from: number,
  to: number,
  total: number,
  line = 0
): Span {
  const height = block.bottom - block.top;
  if (total < 1) {
    return block;
  }
  const top = block.top + (height * (Math.max(1, from) - 1)) / total;
  const bottom = block.top + (height * Math.min(total, to)) / total;
  return { bottom: Math.min(block.bottom, Math.max(bottom, top + line)), top };
}
