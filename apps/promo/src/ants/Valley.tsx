// The valley of ants at dusk, seen from the ground: grass like a forest,
// the trail and two nests, the pebble she speaks from, and far off the
// army coming through the valley's mouth. Everything is a function of the
// global frame, so it runs on unbroken under the scenes' text.
//
// Two layers share one camera: the near layer (ground, grass, ants) at the
// camera's zoom, and the far layer (sky, hills, army, birds) at a gentler
// zoom held on the horizon, so a push in on the ants does not blow up the
// horizon with it.
import { Easing } from "remotion";

import { between } from "../house/House";
import type { Camera } from "../house/House";
import { ease, prog } from "../kit";
import { Ant, colonyAt, speakerAt } from "./Ant";
import { Army, Flock } from "./Army";
import type { ArmyState } from "./Army";
import { AT, HY, NESTS, PEBBLE, TRAIL, rand } from "./world";

// ---- Camera ----

type Key = readonly [frame: number, cam: Camera, glide?: "linear"];

/** A camera at zoom `s` with the trail at world x `fx` held at frame
 *  (540, `sy`). */
const cam = (s: number, fx: number, sy: number): Camera => ({
  fx,
  fy: TRAIL,
  s,
  sx: 540,
  sy,
});

/** Shots: in the grass, with the ants, the verse frames over the valley,
 *  close on her as she speaks, out to both nests, and close at her door. */
const IN_GRASS = cam(2.7, 470, 1460);
const WITH_ANTS = cam(2.2, 610, 1520);
const OVER_VALLEY = cam(1.2, 540, 1540);
const ON_HER = cam(1.7, 700, 1580);
const BOTH_NESTS = cam(1.9, 565, 1470);
const LONG_VERSE = cam(1.1, 540, 1700);
const UNDER_CARD = cam(1.05, 540, 1680);
const BESIDE = cam(1.3, 680, 1600);
const AT_HER_DOOR = cam(3, 800, 1500);

const grow = (c: Camera, by: number): Camera => ({ ...c, s: c.s + by });

const KEYS: Key[] = [
  [0, IN_GRASS],
  [AT[1], cam(2.5, 540, 1480), "linear"],
  [AT[1] + 50, WITH_ANTS],
  [AT[2], grow(WITH_ANTS, -0.06), "linear"],
  [AT[2] + 66, OVER_VALLEY],
  [AT[3], grow(OVER_VALLEY, 0.03), "linear"],
  [AT[3] + 80, ON_HER],
  [AT[4], grow(ON_HER, 0.06), "linear"],
  [AT[4] + 54, BOTH_NESTS],
  [AT[5], grow(BOTH_NESTS, -0.03), "linear"],
  [AT[5] + 70, LONG_VERSE],
  [AT[6], grow(LONG_VERSE, 0.03), "linear"],
  [AT[6] + 60, UNDER_CARD],
  [AT[7], grow(UNDER_CARD, 0.03), "linear"],
  [AT[7] + 50, BESIDE],
  [AT[8], grow(BESIDE, 0.05), "linear"],
  [AT[8] + 70, AT_HER_DOOR],
  [AT[9] + 120, grow(AT_HER_DOOR, 0.15), "linear"],
];

export function camAt(f: number): Camera {
  let i = 0;
  while (i < KEYS.length - 1 && f >= KEYS[i + 1][0]) {
    i += 1;
  }
  const [a, from] = KEYS[i];
  if (i >= KEYS.length - 1) {
    return from;
  }
  const [b, to, glide] = KEYS[i + 1];
  const curve = glide === "linear" ? Easing.linear : ease.inOut;
  return between(from, to, prog(f, a, b, curve));
}

/** The far layer: a gentler zoom, with the horizon a little above the
 *  trail. The closer the shot, the lower the horizon sits behind the ants,
 *  as it would to an eye at their height. */
function farOf(c: Camera): Camera {
  const low = Math.min(1, Math.max(0, (c.s - 1) / 1.1));
  const above = (TRAIL - HY) * (1 - low) + 190 * low;
  return {
    fx: c.fx,
    fy: HY,
    s: 1 + (c.s - 1) * 0.35,
    sx: c.sx,
    sy: c.sy + (TRAIL - c.fy) * c.s - above,
  };
}

const transformOf = (c: Camera) =>
  `translate(${c.sx} ${c.sy}) scale(${c.s}) translate(${-c.fx} ${-c.fy})`;

// ---- The army's approach ----

const linear = Easing.linear;
const HALT = AT[5] + 50;

export function armyAt(f: number): ArmyState {
  return {
    dust:
      prog(f, AT[2] - 34, AT[2] + 60) *
      (1 - 0.7 * prog(f, HALT + 70, HALT + 260)),
    march: 1 - prog(f, HALT, HALT + 60, ease.inOut),
    near:
      0.6 * prog(f, AT[2] - 10, HALT - 20, linear) +
      0.16 * prog(f, HALT - 20, HALT + 60, ease.out),
    show: prog(f, AT[2] - 34, AT[2] + 30),
  };
}

/** The grass sways until the valley falls still. */
const windAt = (f: number) => 1 - 0.85 * prog(f, HALT, HALT + 120, ease.inOut);

// ---- Grass ----

interface Blade {
  key: string;
  x: number;
  y: number;
  h: number;
  w: number;
  bend: number;
  phase: number;
}

/** A thin wall of grass along the back of the trail. */
const BACK: Blade[] = Array.from({ length: 96 }, (_, i) => ({
  bend: (rand(i + 300) - 0.5) * 60,
  h: 50 + rand(i + 100) ** 2 * 360,
  key: `back-${i}`,
  phase: rand(i + 400) * 6,
  w: 6 + rand(i + 200) * 6,
  x: -120 + i * 14 + rand(i) * 10,
  y: TRAIL - 13 - rand(i + 500) * 6,
}));

/** Clumps in front, taller at the edges, low in the middle so they never
 *  rise into the text. [x, count, tallest] */
const CLUMPS = [
  [-30, 7, 900],
  [95, 6, 760],
  [430, 6, 520],
  [505, 4, 430],
  [1000, 6, 760],
  [1100, 7, 900],
] as const;
const FRONT: Blade[] = CLUMPS.flatMap(([cx, n, tall], c) =>
  Array.from({ length: n }, (_, i) => {
    const k = c * 20 + i;
    return {
      bend: (rand(k + 700) - 0.5) * 140,
      h: tall * (0.6 + 0.4 * rand(k + 800)),
      key: `front-${c}-${i}`,
      phase: rand(k + 900) * 6,
      w: 14 + rand(k + 1000) * 12,
      x: cx + (rand(k + 1100) - 0.5) * 90,
      y: TRAIL + 270 + rand(k + 1200) * 120,
    };
  })
);

function bladePath(b: Blade, f: number, wind: number) {
  const sway = Math.sin(f / 46 + b.phase) * b.h * 0.035 * wind;
  const tx = b.x + b.bend + sway;
  const ty = b.y - b.h;
  const mx = b.x + b.bend * 0.35 + sway * 0.4;
  const my = b.y - b.h * 0.55;
  return `M${b.x - b.w / 2} ${b.y}Q${mx - b.w * 0.3} ${my} ${tx} ${ty}Q${mx + b.w * 0.3} ${my} ${b.x + b.w / 2} ${b.y}Z`;
}

function Grass({
  blades,
  f,
  wind,
  fill,
}: {
  blades: readonly Blade[];
  f: number;
  wind: number;
  fill: string;
}) {
  const d = blades.map((b) => bladePath(b, f, wind)).join("");
  return <path d={d} fill={fill} />;
}

// ---- The ground and the far valley ----

const STARS = Array.from({ length: 26 }, (_, i) => ({
  key: `star-${i}`,
  r: 1.4 + rand(i + 50) * 1.6,
  x: -300 + rand(i + 60) * 1680,
  y: HY - 1500 + rand(i + 70) * 900,
}));

const PEBBLES = Array.from({ length: 46 }, (_, i) => {
  const depth = rand(i + 2000);
  return {
    key: `pebble-${i}`,
    rx: 2 + depth * 7,
    x: -200 + rand(i + 2100) * 1480,
    y: HY + 8 + depth * 150,
  };
});

function FarBack({ f }: { f: number }) {
  return (
    <g>
      <rect
        x={-2400}
        y={HY - 3000}
        width={5800}
        height={3004}
        fill="url(#sky)"
      />
      {STARS.map((s, i) => (
        <circle
          key={s.key}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill="#e8eaf2"
          opacity={0.25 + 0.3 * Math.abs(Math.sin(f / 26 + i))}
        />
      ))}
      <ellipse cx={640} cy={HY} rx={620} ry={250} fill="url(#sunGlow)" />
      <circle cx={640} cy={HY + 16} r={44} fill="#fff1d2" opacity={0.85} />
      <path
        d={`M-1400 ${HY}L-600 ${HY - 70}Q-250 ${HY - 150} 60 ${HY - 96}Q260 ${HY - 60} 400 ${HY}Z`}
        fill="#36335f"
      />
      <path
        d={`M660 ${HY}Q820 ${HY - 60} 960 ${HY - 120}Q1180 ${HY - 190} 1500 ${HY - 100}L2600 ${HY - 40}V${HY}Z`}
        fill="#2e2b57"
      />
      <path
        d={`M-1400 ${HY}L-300 ${HY - 30}Q20 ${HY - 70} 250 ${HY - 26}Q340 ${HY - 10} 420 ${HY}Z`}
        fill="#27264c"
      />
    </g>
  );
}

function Ground() {
  return (
    <g>
      <rect x={-2400} y={HY} width={5800} height={3000} fill="url(#ground)" />
      <rect x={-2400} y={HY - 2} width={5800} height={90} fill="url(#haze)" />
      {PEBBLES.map((p) => (
        <ellipse
          key={p.key}
          cx={p.x}
          cy={p.y}
          rx={p.rx}
          ry={p.rx * 0.4}
          fill="#121330"
          opacity={0.7}
        />
      ))}
    </g>
  );
}

function Nest({ x }: { x: number }) {
  const b = TRAIL + 8;
  return (
    <g>
      <path
        d={`M${x - 92} ${b}C${x - 70} ${b - 40} ${x - 34} ${b - 54} ${x} ${b - 54}C${x + 34} ${b - 54} ${x + 70} ${b - 40} ${x + 92} ${b}Z`}
        fill="url(#mound)"
      />
      {Array.from({ length: 16 }, (_, i) => (
        <circle
          key={`grain-${x}-${i}`}
          cx={x - 70 + rand(x + i) * 140}
          cy={b - 6 - rand(x + i + 30) * 36 * (1 - Math.abs(rand(x + i) - 0.5))}
          r={1.2 + rand(x + i + 60) * 1.4}
          fill="#3d3a66"
        />
      ))}
      <path
        d={`M${x - 14} ${b - 2}V${b - 14}A14 14 0 0 1 ${x + 14} ${b - 14}V${b - 2}Z`}
        fill="#05060c"
      />
    </g>
  );
}

function Pebble() {
  return (
    <g>
      <path
        d={`M${PEBBLE.x - 30} ${TRAIL + 4}C${PEBBLE.x - 28} ${TRAIL - 10} ${PEBBLE.x - 12} ${TRAIL - PEBBLE.h - 2} ${PEBBLE.x + 2} ${TRAIL - PEBBLE.h - 2}C${PEBBLE.x + 18} ${TRAIL - PEBBLE.h - 2} ${PEBBLE.x + 30} ${TRAIL - 6} ${PEBBLE.x + 32} ${TRAIL + 4}Z`}
        fill="url(#mound)"
      />
      <path
        d={`M${PEBBLE.x - 16} ${TRAIL - 8}Q${PEBBLE.x - 6} ${TRAIL - PEBBLE.h} ${PEBBLE.x + 8} ${TRAIL - PEBBLE.h}`}
        stroke="#5a5890"
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        opacity={0.7}
      />
    </g>
  );
}

/** Specks of dust lit by the low sun, drifting over the trail. */
function Motes({ f, wind }: { f: number; wind: number }) {
  return (
    <g>
      {Array.from({ length: 22 }, (_, i) => {
        const x =
          ((rand(i + 3000) * 1400 + f * (0.15 + 0.2 * wind)) % 1400) - 160;
        const y = 1330 + rand(i + 3100) * 220 + Math.sin(f / 30 + i) * 10;
        return (
          <circle
            key={`mote-${i}`}
            cx={x}
            cy={y}
            r={1 + rand(i + 3200) * 1.4}
            fill="#ffe7c2"
            opacity={0.25 + 0.3 * Math.abs(Math.sin(f / 18 + i))}
          />
        );
      })}
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <linearGradient
        id="sky"
        gradientUnits="userSpaceOnUse"
        x1="0"
        x2="0"
        y1={HY - 1500}
        y2={HY}
      >
        <stop offset="0" stopColor="#0c1030" />
        <stop offset="0.5" stopColor="#151c4c" />
        <stop offset="0.8" stopColor="#24306f" />
        <stop offset="0.92" stopColor="#5d5590" />
        <stop offset="0.975" stopColor="#c98f80" />
        <stop offset="1" stopColor="#efb58c" />
      </linearGradient>
      <radialGradient id="sunGlow">
        <stop offset="0" stopColor="#f7c98f" stopOpacity="0.6" />
        <stop offset="0.5" stopColor="#efb58c" stopOpacity="0.18" />
        <stop offset="1" stopColor="#efb58c" stopOpacity="0" />
      </radialGradient>
      <linearGradient
        id="ground"
        gradientUnits="userSpaceOnUse"
        x1="0"
        x2="0"
        y1={HY}
        y2={HY + 760}
      >
        <stop offset="0" stopColor="#2b2650" />
        <stop offset="0.4" stopColor="#1c1b3c" />
        <stop offset="1" stopColor="#0a0b1a" />
      </linearGradient>
      <linearGradient id="haze" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#efb58c" stopOpacity="0.35" />
        <stop offset="1" stopColor="#efb58c" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="mound" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#34325e" />
        <stop offset="1" stopColor="#17172f" />
      </linearGradient>
      <linearGradient id="antBody" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#5a5e9c" />
        <stop offset="1" stopColor="#1f2140" />
      </linearGradient>
      <radialGradient id="antHalo">
        <stop offset="0" stopColor="#f3d696" stopOpacity="0.55" />
        <stop offset="0.45" stopColor="#f3d696" stopOpacity="0.2" />
        <stop offset="1" stopColor="#f3d696" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="bannerGlow">
        <stop offset="0" stopColor="#f6dfa8" stopOpacity="0.55" />
        <stop offset="1" stopColor="#f6dfa8" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="dust">
        <stop offset="0" stopColor="#f0c39c" stopOpacity="0.7" />
        <stop offset="0.6" stopColor="#d9a088" stopOpacity="0.26" />
        <stop offset="1" stopColor="#c98f80" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="vignette" cx="0.5" cy="0.55" r="0.75">
        <stop offset="0.6" stopColor="#05060b" stopOpacity="0" />
        <stop offset="1" stopColor="#05060b" stopOpacity="0.55" />
      </radialGradient>
    </defs>
  );
}

/** Birds in formation with the army: in from the right, then gliding. */
function ArmyBirds({ f }: { f: number }) {
  const inP = prog(f, AT[2] - 10, AT[2] + 190, ease.out);
  if (inP <= 0) {
    return null;
  }
  const glide = 1 - 0.6 * prog(f, HALT, HALT + 80);
  return (
    <Flock
      x={430 + 900 * (1 - inP)}
      y={HY - 170 + Math.sin(f / 50) * 8}
      size={1}
      dir={-1}
      f={f}
      flap={glide}
      color="#141533"
      count={13}
    />
  );
}

export function Valley({ f }: { f: number }) {
  const c = camAt(f);
  const far = transformOf(farOf(c));
  const near = transformOf(c);
  const wind = windAt(f);
  const { behind, front } = colonyAt(f);
  const her = speakerAt(f);
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{ left: 0, position: "absolute", top: 0 }}
    >
      <Defs />
      <g transform={far}>
        <FarBack f={f} />
        <Ground />
        <Army state={armyAt(f)} f={f} />
        <ArmyBirds f={f} />
      </g>
      <g transform={near}>
        <Grass blades={BACK} f={f} wind={wind} fill="#1e1d44" />
        {behind.map((p, i) => (
          <Ant key={`behind-${i}`} pose={p} f={f} />
        ))}
        {NESTS.map((x) => (
          <Nest key={`nest-${x}`} x={x} />
        ))}
        <Pebble />
        <Ant pose={her} f={f} />
        {front.map((p, i) => (
          <Ant key={`front-${i}`} pose={p} f={f} />
        ))}
        <Grass blades={FRONT} f={f} wind={wind} fill="#0b0c1c" />
        <Motes f={f} wind={wind} />
      </g>
      <rect width={1080} height={1920} fill="url(#vignette)" />
    </svg>
  );
}
