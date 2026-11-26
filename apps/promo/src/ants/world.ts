// The valley of "The ant who spoke", laid out in world coordinates that
// match the frame (1080 x 1920) at zoom 1, and the film's timeline. The
// valley is drawn from the global frame, so the scenes above it only carry
// text and every cut lands on the same picture.

import { RECITE_LEAD, RECITE_TAIL } from "../series/cards";

const FPS = 30;

/** The three recordings of 27:17-19 (public/audio/recitation), in seconds;
 *  cut back to back from one recording, so each starts the moment the one
 *  before ends. */
export const CLIPS_27 = [
  { ayah: 17, seconds: 6.36 },
  { ayah: 18, seconds: 25.39 },
  { ayah: 19, seconds: 31.13 },
] as const;
/** Seconds into the recitation where each clip starts, and where all end. */
export const CLIP_AT = [0, 1, 2, 3].map((i) =>
  CLIPS_27.slice(0, i).reduce((sum, c) => sum + c.seconds, 0)
);
const frameOf = (seconds: number) => Math.round(seconds * FPS);
/** The hurry (scene 5) runs under the last four seconds of 27:18's card, so
 *  27:19 follows 27:18 with no gap. */
const HURRY_LENGTH = 120;
const CARD_18 = frameOf(CLIP_AT[2]) - frameOf(CLIP_AT[1]);

/** Scene lengths in frames, scenes 1 to 10 (2,855 frames, 95 s). Scenes 3
 *  to 6 follow the recitation: 27:17 with a lead-in before his first word,
 *  27:18 (its card spans scenes 4 and 5), 27:19 with a pause after his
 *  last. */
export const ANT_LENGTHS = [
  120,
  150,
  RECITE_LEAD + frameOf(CLIP_AT[1]),
  CARD_18 - HURRY_LENGTH,
  HURRY_LENGTH,
  frameOf(CLIP_AT[3]) - frameOf(CLIP_AT[2]) + RECITE_TAIL,
  240,
  150,
  150,
  120,
];

/** The frame each scene starts on. */
export const AT = ANT_LENGTHS.map((_, i) =>
  ANT_LENGTHS.slice(0, i).reduce((a, b) => a + b, 0)
);
export const ANT_DURATION = ANT_LENGTHS.reduce((a, b) => a + b, 0);

/** The horizon, where the army comes, and the ants' trail. */
export const HY = 1240;
export const TRAIL = 1560;

/** The two nests (the x of each door) and the pebble she speaks from. */
export const NESTS = [300, 830] as const;
export const PEBBLE = { h: 11, x: 714 };
/** Where she waits by her nest once the others are in. */
export const AT_DOOR = 796;

/** A repeatable pseudo-random number in [0, 1) for index `i`. */
export const rand = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43_758.5453;
  return s - Math.floor(s);
};
