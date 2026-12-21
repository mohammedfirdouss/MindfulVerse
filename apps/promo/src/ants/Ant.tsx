// The ants: a round, friendly ant seen side on (no eyes, no mouth), the
// colony walking the trail with seeds, and the one who spoke. The others
// stop to listen while she speaks (scene 4) and then hurry into the nests
// (scene 5); she sees them in, then waits by her own door.
import { ease, prog } from "../kit";
import { AT, AT_DOOR, NESTS, PEBBLE, SHE_SAYS, TRAIL, rand } from "./world";

export interface AntPose {
  /** Feet, in world coordinates. */
  x: number;
  y: number;
  /** 1 faces right, -1 left; values between are mid-turn. */
  face: number;
  /** Gait phase, in radians. */
  walk: number;
  scale: number;
  opacity: number;
  seed: boolean;
  /** Antennae raised, 0-1. */
  lift: number;
  /** Her soft light, 0-1 (only the ant who spoke has any). */
  light: number;
}

const BODY = "url(#antBody)";
const LEG = "#1a1c38";
/** Every ant's size against the grass and the nests. */
const ANT_SIZE = 1.35;
const SEED = "#e0c48a";
const SEED_DARK = "#9a7a48";
const RIM = "#ecd29a";

/** One side's three legs, as a path: hip, knee above, foot on the ground. */
function legs(walk: number, side: number) {
  let d = "";
  for (let k = 0; k < 3; k += 1) {
    const p = walk + k * Math.PI + side * Math.PI;
    const hx = -1 + k * 3.4;
    const fx = hx + (k - 1) * 6 + Math.sin(p) * 3.4;
    const fy = -Math.max(0, Math.cos(p)) * 2.4;
    const kx = (hx + fx) / 2 + (k - 1) * 1.5;
    d += `M${hx} -7L${kx} -11.5L${fx} ${fy}`;
  }
  return d;
}

export function Ant({ pose, f }: { pose: AntPose; f: number }) {
  if (pose.opacity <= 0) {
    return null;
  }
  const { lift, light } = pose;
  const sway = Math.sin(f / 9 + pose.x / 40) * 1.2;
  const tipY = -24 - lift * 5;
  return (
    <g opacity={pose.opacity}>
      {/* Her light is round whichever way she faces, so a turn never
          narrows it. */}
      {light > 0 ? (
        <circle
          cx={pose.x}
          cy={pose.y - 12 * pose.scale}
          r={46 * pose.scale}
          fill="url(#antHalo)"
          opacity={light}
        />
      ) : null}
      <g
        transform={`translate(${pose.x} ${pose.y}) scale(${pose.face * pose.scale} ${pose.scale})`}
      >
        <path
          d={legs(pose.walk, 1)}
          stroke={LEG}
          strokeWidth={1.3}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.7}
        />
        <g
          stroke={RIM}
          strokeOpacity={light * 0.7}
          strokeWidth={light > 0 ? 0.8 : 0}
        >
          <ellipse
            cx={-10}
            cy={-10}
            rx={8.6}
            ry={6.4}
            fill={BODY}
            transform="rotate(-14 -10 -10)"
          />
          <circle cx={-3.4} cy={-9} r={2.1} fill={BODY} />
          <ellipse
            cx={2.6}
            cy={-10}
            rx={5.3}
            ry={3.5}
            fill={BODY}
            transform="rotate(-10 2.6 -10)"
          />
          <circle cx={10.6} cy={-12.6} r={4.6} fill={BODY} />
        </g>
        <path
          d={`M12 -16.5L${15 + lift} ${-22 - lift * 3}L${21 + sway} ${tipY + 2}M10 -16.8L${11 + lift} ${-23 - lift * 3}L${16 + sway} ${tipY}`}
          stroke={LEG}
          strokeWidth={1.2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pose.seed ? (
          <ellipse
            cx={17.5}
            cy={-16}
            rx={6.2}
            ry={4.4}
            fill={SEED}
            stroke={SEED_DARK}
            strokeWidth={0.8}
            transform="rotate(24 17.5 -16)"
          />
        ) : null}
        <path
          d={legs(pose.walk, 0)}
          stroke={LEG}
          strokeWidth={1.4}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </g>
  );
}

// ---- The colony ----

interface Walker {
  /** Lane: how far in front of the trail line (positive is nearer). */
  dy: number;
  x0: number;
  /** Speed in world px a frame; the sign is the direction. */
  v: number;
  seed: boolean;
}

/** Ants wrap round this span, which is wider than any shot of the trail. */
const WRAP_MIN = -170;
const WRAP_SPAN = 1420;
const wrap = (x: number) =>
  WRAP_MIN + ((((x - WRAP_MIN) % WRAP_SPAN) + WRAP_SPAN) % WRAP_SPAN);

const LANES = [-12, -4, 5, 14] as const;
const WALKERS: Walker[] = Array.from({ length: 22 }, (_, i) => {
  const dir = i % 2 === 0 ? 1 : -1;
  return {
    dy: LANES[i % LANES.length],
    seed: dir === 1 ? i % 4 !== 2 : i % 3 === 0,
    v: dir * (0.85 + rand(i) * 0.5),
    x0: rand(i + 40) * WRAP_SPAN,
  };
});

/** They slow to a stop to listen (scene 4) and hurry in at scene 5. */
const LISTEN_FROM = AT[3] + SHE_SAYS + 12;
const LISTEN_TO = AT[3] + SHE_SAYS + 68;
const HURRY = AT[4] + 2;

/** Walking time: the frame, until they slow and stand still to listen. */
function walkClock(f: number) {
  if (f <= LISTEN_FROM) {
    return f;
  }
  const span = LISTEN_TO - LISTEN_FROM;
  const u = Math.min(1, (f - LISTEN_FROM) / span);
  return LISTEN_FROM + span * (u - (u * u) / 2);
}

const nearestNest = (x: number) => {
  const [a, b] = NESTS;
  return Math.abs(b - x) < Math.abs(a - x) ? b : a;
};

function walkerPose(w: Walker, i: number, f: number): AntPose {
  const clock = walkClock(Math.min(f, HURRY));
  const dir = Math.sign(w.v);
  const x = wrap(w.x0 + w.v * clock);
  const walk = clock * Math.abs(w.v) * 0.55 + i;
  const pose: AntPose = {
    face: dir,
    lift: 0.6 * prog(f, LISTEN_FROM, LISTEN_TO) * (f < HURRY ? 1 : 0),
    light: 0,
    opacity: 1,
    scale: ANT_SIZE * (1 + w.dy / 110),
    seed: w.seed,
    walk,
    x,
    y: TRAIL + w.dy,
  };
  if (f <= HURRY) {
    return pose;
  }
  // The hurry: straight for the nearest door, faster the further it is.
  const door = nearestNest(x);
  const d = door - x;
  const from = HURRY + Math.round(rand(i + 7) * 26);
  const dur = Math.min(100, Math.max(54, Math.abs(d) / 2.6));
  const p = prog(f, from, from + dur, ease.inOut);
  const turn = prog(f, from - 6, from + 2, ease.inOut);
  const toward = Math.sign(d) || dir;
  return {
    ...pose,
    face: dir + (toward - dir) * turn,
    opacity: 1 - prog(p, 0.84, 1, ease.inOut),
    scale: pose.scale * (1 - 0.15 * prog(p, 0.84, 1)),
    walk: walk + Math.abs(d) * p * 0.5,
    x: x + d * p,
  };
}

/** The colony at frame `f`, split into the lanes behind the nests and the
 *  lanes in front of them. */
export function colonyAt(f: number) {
  const poses = WALKERS.map((w, i) => walkerPose(w, i, f)).filter(
    (p) => p.opacity > 0
  );
  poses.sort((a, b) => a.y - b.y);
  return {
    behind: poses.filter((p) => p.y < TRAIL),
    front: poses.filter((p) => p.y >= TRAIL),
  };
}

// ---- The ant who spoke ----

/** She walks the trail to the pebble, climbs it, turns to the others to
 *  speak (scene 4), then sees them in and waits by her door (scene 5 on). */
const CLIMB_AT = AT[2] + 160;
const CLIMB = 26;
const TURN_AT = AT[3] + SHE_SAYS - 18;
const DOWN_AT = AT[4] + 22;
const DOOR_BY = AT[4] + 96;
const LOOK_OUT = AT[4] + 104;
const SPEED = 1.05;

export function speakerAt(f: number): AntPose {
  const foot = PEBBLE.x - 22;
  const base: AntPose = {
    face: 1,
    lift: 0,
    light: 0.85 * prog(f, CLIMB_AT, AT[3] + 30, ease.inOut),
    opacity: 1,
    scale: ANT_SIZE * 1.06,
    seed: false,
    walk: f * SPEED * 0.55,
    x: foot - (CLIMB_AT - f) * SPEED,
    y: TRAIL,
  };
  if (f < CLIMB_AT) {
    return base;
  }
  // Up the pebble.
  const up = prog(f, CLIMB_AT, CLIMB_AT + CLIMB, ease.inOut);
  // Turn to the others, antennae up while she speaks.
  const turned = prog(f, TURN_AT, TURN_AT + 18, ease.inOut);
  const lift =
    prog(f, TURN_AT + 10, TURN_AT + 30) * (1 - 0.6 * prog(f, AT[4], DOWN_AT));
  // Down again, and along to her door; then she turns to look out.
  const down = prog(f, DOWN_AT, DOWN_AT + 20, ease.inOut);
  const along = prog(f, DOWN_AT + 10, DOOR_BY, ease.inOut);
  const back = prog(f, DOWN_AT - 14, DOWN_AT, ease.inOut);
  const out = prog(f, LOOK_OUT, LOOK_OUT + 18, ease.inOut);
  const face = 1 - 2 * turned + 2 * back - 2 * out;
  const walking =
    Math.min(f, CLIMB_AT + CLIMB) + Math.max(0, Math.min(f, DOOR_BY) - DOWN_AT);
  // Still at last: only a slow breath of the antennae.
  const breath =
    0.25 * (0.5 + 0.5 * Math.sin(f / 22)) * prog(f, DOOR_BY, LOOK_OUT + 30);
  return {
    ...base,
    face,
    lift: lift + breath,
    walk: walking * SPEED * 0.55,
    x: foot + 22 * up + (AT_DOOR - PEBBLE.x) * along,
    y: TRAIL - PEBBLE.h * (up - down),
  };
}
