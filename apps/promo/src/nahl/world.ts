// The timeline of "For you": one word, لَكُمْ, through An-Nahl's gifts, to
// the bee and its homes in the mountains, the mountains given to us, and
// 16:18. The bee's sets are reused from "The bee" (bee/), drawn at that
// video's own frames, so they move exactly as they did there.

import surah16 from "../../../web/public/data/quran/16.json";
import {
  AT as BEE_AT,
  HOLD as BEE_HOLD,
  RECITED as BEE_RECITED,
} from "../bee/world";
import {
  RECITE_LEAD,
  RECITE_TAIL,
  frameAt,
  recited,
  verseOf,
} from "../series/cards";
import type { Recited } from "../series/cards";
import minshawiSegments from "./minshawi-segments.json";

/** How long his 16:18 recording runs (ffprobe), in milliseconds. */
const RECORDING_18_MS = 10_588;

/** The two verses he recites: 16:68 (timings from "The bee") and 16:18. */
export const RECITED: Record<18 | 68, Recited> = {
  18: recited(16, 18, verseOf(surah16, 18, "16").arabic, minshawiSegments),
  68: BEE_RECITED[68],
};
export const HOLD: Record<18 | 68, number> = {
  18: frameAt(RECORDING_18_MS) + RECITE_TAIL,
  68: BEE_HOLD[68],
};

/** The scenes, in order, with their lengths in frames at 30 fps. */
export const SCENE = {
  word: 0,
  title: 1,
  rain: 2,
  night: 3,
  cattle: 4,
  senses: 5,
  turn: 6,
  homes: 7,
  cliff: 8,
  back: 9,
  honey: 10,
  mountains: 11,
  count: 12,
  close: 13,
} as const;

export const LENGTHS = [
  120, // the word
  140, // the surah
  165, // 16:10, rain
  165, // 16:12, night and day
  210, // 16:66, milk
  210, // 16:78, hearing and sight
  90, // the turn: the bee at dawn ("The bee", scene 1)
  RECITE_LEAD + HOLD[68], // 16:68, recited ("The bee", scene 2)
  195, // why the mountains
  150, // Ibn Kathir: straight back home
  180, // 16:69, the honey
  210, // 16:81, the mountains given to you
  RECITE_LEAD + HOLD[18], // 16:18, recited
  120, // the close
];

export const AT = LENGTHS.map((_, i) =>
  LENGTHS.slice(0, i).reduce((a, b) => a + b, 0)
);
export const FOR_YOU_DURATION = LENGTHS.reduce((a, b) => a + b, 0);

/** The frame his recording of each verse starts on. */
export const recitingFrom = (ayah: 18 | 68) =>
  AT[ayah === 68 ? SCENE.homes : SCENE.count] + RECITE_LEAD;

/** Frames of "The bee" to draw its sets at, for this video's frame `f`. */
export const beeFrame = {
  /** The turn and 16:68 line up with that video's scenes 1 and 2. */
  journey: (f: number) => f - AT[SCENE.turn],
  /** Close on the combs under the ledge, nearly still. */
  cliff: (f: number) => BEE_AT[1] + 140 + 0.15 * (f - AT[SCENE.cliff]),
  /** Out through the blossom on the glowing paths. */
  orchard: (f: number) => BEE_AT[2] + 40 + (f - AT[SCENE.back]),
  /** Into the comb as it fills with honey in its colours. */
  comb: (f: number) => BEE_AT[2] + 430 + (f - AT[SCENE.honey]),
};

/** A set's opacity: in over the cut into scene `from`, out over the cut out
 *  of scene `to`. */
export function shownIn(f: number, from: number, to: number) {
  const fadeIn = from === 0 ? 1 : clamp01((f - AT[from] + 10) / 20);
  const end = AT[to + 1];
  const fadeOut = end === undefined ? 1 : clamp01((end + 10 - f) / 20);
  return Math.min(fadeIn, fadeOut);
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
