// The valley of "The ant who spoke", laid out in world coordinates that
// match the frame (1080 x 1920) at zoom 1, and the film's timeline. The
// valley is drawn from the global frame, so the scenes above it only carry
// text and every cut lands on the same picture.

import surah27 from "../../../web/public/data/quran/27.json";
import {
  RECITE_LEAD,
  backToBack,
  recited,
  startOf,
  verseOf,
} from "../series/cards";

/** His word timings for 27:17-19 (series/alafasy-segments.json), each
 *  checked word for word against the app's Arabic. */
export const RECITED_27 = [17, 18, 19].map((ayah) =>
  recited(27, ayah, verseOf(surah27, ayah, "27").arabic)
);
const [R17, R18, R19] = RECITED_27;
/** Frames from his first recording's start to each recording's start: back
 *  to back, each after the card before has held to just after its last
 *  word. */
export const CLIP_AT = backToBack(RECITED_27);
/** The hurry (scene 5) runs under the last four seconds of 27:18's card, so
 *  27:19 follows 27:18 with no gap. */
const HURRY_LENGTH = 120;
/** Frames into 27:18's card (and recording) where he recites «قَالَتۡ»
 *  (she said): the ant who spoke has turned to the others by then. */
export const SHE_SAYS = startOf(R18, "قَالَتۡ");

/** Scene lengths in frames, scenes 1 to 10. Scenes 3 to 6 follow the
 *  recitation: 27:17 with a lead-in before his recording, 27:18 (its card
 *  spans scenes 4 and 5), 27:19; each card holds to just after his last
 *  word. */
export const ANT_LENGTHS = [
  120,
  150,
  RECITE_LEAD + R17.hold,
  R18.hold - HURRY_LENGTH,
  HURRY_LENGTH,
  R19.hold,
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
