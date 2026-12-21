// The timeline of "Two gardens", and the two men. The gardens are drawn
// from the global frame, so the scenes above them only carry text and every
// cut lands on the same picture.

import surah18 from "../../../web/public/data/quran/18.json";
import { RECITE_LEAD, backToBack, recited, verseOf } from "../series/cards";
import type { Look } from "../sitwith/Character";
import { LOOKS } from "../sitwith/Character";

/** His word timings for 18:32, 34, 35, 39 and 42
 *  (series/alafasy-segments.json), each checked word for word against the
 *  app's Arabic. */
export const [R32, R34, R35, R39, R42] = [32, 34, 35, 39, 42].map((ayah) =>
  recited(18, ayah, verseOf(surah18, ayah, "18").arabic)
);

/** Frames from 18:32's recording start to 18:34's, 18:35's and 18:39's:
 *  back to back, each after the card before has held to just after its
 *  last word. 18:42 comes later, after the commentary and the ruin. */
export const CLIP_AT = backToBack([R32, R34, R35, R39]);

/** Scene lengths in frames, scenes 1 to 11. The verse scenes follow the
 *  recitation: 18:32 and 18:42 open with a lead-in before his recording,
 *  and each card holds to just after his last word. */
export const GARDEN_LENGTHS = [
  120,
  RECITE_LEAD + R32.hold,
  R34.hold,
  R35.hold,
  R39.hold,
  270,
  150,
  RECITE_LEAD + R42.hold,
  180,
  150,
  120,
];

/** The frame each scene starts on. */
export const AT = GARDEN_LENGTHS.map((_, i) =>
  GARDEN_LENGTHS.slice(0, i).reduce((a, b) => a + b, 0)
);
export const GARDEN_DURATION = GARDEN_LENGTHS.reduce((a, b) => a + b, 0);

/** The owner of the two gardens: a wine kaftan with gold at the neck and a
 *  gold-trimmed cap, the same in every scene. */
export const RICH: Look = {
  cap: "#f4f1ea",
  robe: "#7a2e3e",
  robeShade: "#521d2a",
  skin: "#7a4b2e",
  trim: "#e3c98f",
};
/** His friend, in plain earth-brown cloth. */
export const FRIEND: Look = LOOKS.earth;

/** The horizon, and the path the two men walk along. */
export const HY = 1150;
export const PATH_Y = 1760;

/** A repeatable pseudo-random number in [0, 1) for index `i`. */
export const rand = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43_758.5453;
  return s - Math.floor(s);
};
