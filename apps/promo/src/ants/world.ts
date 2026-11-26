// The valley of "The ant who spoke", laid out in world coordinates that
// match the frame (1080 x 1920) at zoom 1, and the film's timeline. The
// valley is drawn from the global frame, so the scenes above it only carry
// text and every cut lands on the same picture.

/** Scene lengths in frames, scenes 1 to 10 (1,980 frames, 66 s). */
export const ANT_LENGTHS = [
  120, 150, 210, 270, 120, 450, 240, 150, 150, 120,
] as const;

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
