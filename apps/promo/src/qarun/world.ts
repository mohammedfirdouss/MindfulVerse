// The timeline of "The man who said, I earned it", and what the sets share.
// The sets are drawn from the global frame, so the scenes above them only
// carry text and every cut lands on the same picture.

import surah28 from "../../../web/public/data/quran/28.json";
import {
  RECITE_LEAD,
  RECITE_TAIL,
  frameAt,
  recited,
  verseOf,
} from "../series/cards";
import type { Recited } from "../series/cards";
import type { Look } from "../sitwith/Character";
import minshawiSegments from "./minshawi-segments.json";

/** The four verses, in the order they are recited. */
export const AYAHS = [76, 79, 81, 83] as const;
export type Ayah = (typeof AYAHS)[number];

/** How long each of al-Minshawi's recordings runs (ffprobe), in
 *  milliseconds: each card holds for its whole recording, plus a pause. */
const RECORDING_MS: Record<Ayah, number> = {
  76: 30_702,
  79: 20_984,
  81: 18_712,
  83: 16_805,
};

/** Verses whose word timings do not yet match the app's Arabic word for
 *  word: their cards show without the word highlight. QUL gives 28:79 21
 *  timings, but the app's Arabic has 20 words. */
const UNMATCHED: ReadonlySet<Ayah> = new Set<Ayah>([79]);

/** His word timings for each verse (qarun/minshawi-segments.json), checked
 *  word for word against the app's Arabic; undefined while they do not
 *  match. */
export const RECITED: Record<Ayah, Recited | undefined> = {
  76: timed(76),
  79: timed(79),
  81: timed(81),
  83: timed(83),
};

function timed(ayah: Ayah): Recited | undefined {
  if (UNMATCHED.has(ayah)) {
    return undefined;
  }
  return recited(
    28,
    ayah,
    verseOf(surah28, ayah, "28").arabic,
    minshawiSegments
  );
}

/** Frames each verse's card holds: his whole recording, then a pause. */
export const HOLD: Record<Ayah, number> = {
  76: frameAt(RECORDING_MS[76]) + RECITE_TAIL,
  79: frameAt(RECORDING_MS[79]) + RECITE_TAIL,
  81: frameAt(RECORDING_MS[81]) + RECITE_TAIL,
  83: frameAt(RECORDING_MS[83]) + RECITE_TAIL,
};

/** Scene lengths in frames, scenes 1 to 7. The verse scenes follow the
 *  recitation: 28:76 and 28:83 open with a lead-in before his recording;
 *  28:79 and 28:81 follow on with none. */
export const QARUN_LENGTHS = [
  90,
  RECITE_LEAD + HOLD[76],
  HOLD[79],
  HOLD[81],
  90,
  RECITE_LEAD + HOLD[83],
  120,
];

/** The frame each scene starts on. */
export const AT = QARUN_LENGTHS.map((_, i) =>
  QARUN_LENGTHS.slice(0, i).reduce((a, b) => a + b, 0)
);
export const QARUN_DURATION = QARUN_LENGTHS.reduce((a, b) => a + b, 0);

/** The scene (0 to 6) whose card each verse sits on, and the card frame
 *  his recording starts on. */
export const CARD: Record<Ayah, { scene: number; lead: number }> = {
  76: { lead: RECITE_LEAD, scene: 1 },
  79: { lead: 0, scene: 2 },
  81: { lead: 0, scene: 3 },
  83: { lead: RECITE_LEAD, scene: 5 },
};

/** The frame his recording of a verse starts on. */
export const recitingFrom = (ayah: Ayah) =>
  AT[CARD[ayah].scene] + CARD[ayah].lead;

/** The rich man: a deep wine robe with gold at the neck and a gold cap,
 *  the same wherever he is. */
export const RICH: Look = {
  cap: "#e3c98f",
  robe: "#5a1f3a",
  robeShade: "#3a1226",
  skin: "#7a4b2e",
  trim: "#e3c98f",
};
/** The men who carry his keys and chests, in plain cloth. */
export const BEARER: Look = {
  cap: "#e9e3d4",
  robe: "#8a7356",
  robeShade: "#5f4e3a",
  skin: "#6b4026",
  trim: "#e9e3d4",
};

/** The series' gold, and a paler one for light. */
export const GOLD = "#c9a66b";
export const GOLD_LIGHT = "#ecd29a";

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
