// The timeline of "The bee", and what the sets share. The sets are drawn
// from the global frame, so the scenes above them only carry text and every
// cut lands on the same picture.

import surah16 from "../../../web/public/data/quran/16.json";
import {
  RECITE_LEAD,
  RECITE_TAIL,
  frameAt,
  recited,
  verseOf,
} from "../series/cards";
import type { Recited } from "../series/cards";
import minshawiSegments from "./minshawi-segments.json";

/** The two verses, in the order they are recited. */
export const AYAHS = [68, 69] as const;
export type Ayah = (typeof AYAHS)[number];

/** How long each of al-Minshawi's recordings runs (ffprobe), in
 *  milliseconds: each card holds for its whole recording, plus a pause. */
const RECORDING_MS: Record<Ayah, number> = {
  68: 13_644,
  69: 29_396,
};

/** His word timings for each verse (bee/minshawi-segments.json), checked
 *  word for word against the app's Arabic. */
export const RECITED: Record<Ayah, Recited> = {
  68: recited(16, 68, verseOf(surah16, 68, "16").arabic, minshawiSegments),
  69: recited(16, 69, verseOf(surah16, 69, "16").arabic, minshawiSegments),
};

/** Frames each verse's card holds: his whole recording, then a pause. */
export const HOLD: Record<Ayah, number> = {
  68: frameAt(RECORDING_MS[68]) + RECITE_TAIL,
  69: frameAt(RECORDING_MS[69]) + RECITE_TAIL,
};

/** Scene lengths in frames, scenes 1 to 5: the title, 16:68 (with a
 *  lead-in before his recording), 16:69 (following on with none), the
 *  falling drop, and the close. */
export const BEE_LENGTHS = [90, RECITE_LEAD + HOLD[68], HOLD[69], 100, 105];

/** The frame each scene starts on. */
export const AT = BEE_LENGTHS.map((_, i) =>
  BEE_LENGTHS.slice(0, i).reduce((a, b) => a + b, 0)
);
export const BEE_DURATION = BEE_LENGTHS.reduce((a, b) => a + b, 0);

/** The scene (0 to 4) whose card each verse sits on, and the card frame
 *  his recording starts on. */
export const CARD: Record<Ayah, { scene: number; lead: number }> = {
  68: { lead: RECITE_LEAD, scene: 1 },
  69: { lead: 0, scene: 2 },
};

/** The frame his recording of a verse starts on. */
export const recitingFrom = (ayah: Ayah) =>
  AT[CARD[ayah].scene] + CARD[ayah].lead;

/** The series' gold, and a paler one for light. */
export const GOLD = "#c9a66b";
export const GOLD_LIGHT = "#ecd29a";

/** Honey "of diverse colours", palest to darkest. */
export const HONEY = ["#f4d27a", "#e6aa3a", "#cf8424", "#a95a17", "#7a3a12"];

/** A repeatable pseudo-random number in [0, 1) for index `i`. */
export const rand = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43_758.5453;
  return s - Math.floor(s);
};

/** A set's opacity: in over the cut into scene `from`, out over the cut
 *  out of scene `to` (or never, for the last). */
export function shownIn(f: number, from: number, to: number) {
  const fadeIn = from === 0 ? 1 : clamp01((f - AT[from] + 10) / 20);
  const end = AT[to + 1];
  const fadeOut = end === undefined ? 1 : clamp01((end + 10 - f) / 20);
  return Math.min(fadeIn, fadeOut);
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
