// The new sets of "For you": the night sky, rain on grass, a night and a
// day, cattle grazing at first light, hearing and sight as rings and rays,
// and mountains at dusk. Each is drawn from `t`, frames into its own scene
// (a little below zero during the cut in). Everything sits in the lower
// part of the frame or is quiet enough to sit behind a scrim, so nothing
// busy is ever behind words. No people anywhere.
import type { ReactNode } from "react";
import { interpolate } from "remotion";

import { GOLD, GOLD_LIGHT, rand } from "../bee/world";
import { ease, prog } from "../kit";

const W = 1080;
const H = 1920;

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      style={{ left: 0, position: "absolute", top: 0 }}
    >
      {children}
    </svg>
  );
}

/** Small stars that breathe, `count` of them, from `seed`. */
function Stars({
  t,
  count = 90,
  seed = 0,
  opacity = 1,
  maxY = 1300,
}: {
  t: number;
  count?: number;
  seed?: number;
  opacity?: number;
  maxY?: number;
}) {
  return (
    <g opacity={opacity}>
      {Array.from({ length: count }, (_, i) => {
        const x = W * rand(seed + i);
        const y = maxY * rand(seed + i + 500);
        const r = 1.6 + 2.6 * rand(seed + i + 900);
        const breath = 0.55 + 0.45 * Math.sin(t / (18 + 14 * rand(i)) + i);
        return (
          <circle key={i} cx={x} cy={y} r={r} fill="#f3ead2" opacity={breath} />
        );
      })}
    </g>
  );
}

const NIGHT = (
  <linearGradient id="n-night" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stopColor="#0c0e18" />
    <stop offset="0.7" stopColor="#1b2559" />
    <stop offset="1" stopColor="#24306f" />
  </linearGradient>
);

/** The night sky, with a low glow on the horizon. */
export function Sky({ t, seed = 0 }: { t: number; seed?: number }) {
  return (
    <Frame>
      <defs>
        {NIGHT}
        <radialGradient id="n-glow" cx="0.5" cy="1" r="0.7">
          <stop offset="0" stopColor="#3a4a9a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#3a4a9a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#n-night)" />
      <rect width={W} height={H} fill="url(#n-glow)" />
      <Stars t={t} seed={seed} count={110} maxY={1800} />
    </Frame>
  );
}

/** A soft ridge of hills along the bottom, `base` high. */
function Hills({
  base,
  fill,
  seed,
}: {
  base: number;
  fill: string;
  seed: number;
}) {
  const pts = Array.from({ length: 7 }, (_, i) => [
    -100 + i * 220,
    base - 60 * rand(seed + i),
  ]);
  const d = pts
    .map(([x, y], i) =>
      i === 0 ? `M${x} ${y}` : `Q${x - 110} ${pts[i - 1][1] - 40} ${x} ${y}`
    )
    .join(" ");
  return <path d={`${d} V${H} H-100Z`} fill={fill} />;
}

/** 16:10: rain falling through the dark onto a hill, and grass rising. */
export function Rain({ t }: { t: number }) {
  const grow = (i: number) =>
    prog(t, 20 + 2 * (i % 23), 120 + 2 * (i % 23), ease.out);
  return (
    <Frame>
      <defs>
        <linearGradient id="n-rain" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0f1322" />
          <stop offset="0.75" stopColor="#1e2c4c" />
          <stop offset="1" stopColor="#24405a" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#n-rain)" />
      {Array.from({ length: 140 }, (_, i) => {
        const x = W * rand(i + 40) + 0.08 * ((t * 22 + 1900 * rand(i)) % 1900);
        const y = ((t * 22 + 1900 * rand(i + 300)) % 2000) - 80;
        return (
          <line
            key={i}
            x1={x}
            y1={y}
            x2={x + 6}
            y2={y + 60}
            stroke="#b5c2ef"
            strokeWidth={2.4}
            strokeLinecap="round"
            opacity={0.25 + 0.3 * rand(i + 700)}
          />
        );
      })}
      <Hills base={1620} fill="#1d3a2c" seed={3} />
      {Array.from({ length: 110 }, (_, i) => {
        const x = 10 + i * 9.7 + 6 * rand(i + 60);
        const base = 1640 + 40 * rand(i + 80);
        const h = (60 + 110 * rand(i + 20)) * grow(i);
        const lean = 18 * (rand(i + 99) - 0.5) + 4 * Math.sin(t / 20 + i);
        return (
          <path
            key={i}
            d={`M${x - 4} ${base} Q${x + lean / 2} ${base - h / 2} ${x + lean} ${base - h} Q${x + lean / 2 + 2} ${base - h / 2} ${x + 4} ${base}Z`}
            fill={i % 3 === 0 ? "#5d9a5a" : "#3f7a48"}
          />
        );
      })}
      <rect y={1700} width={W} height={220} fill="#16301f" />
    </Frame>
  );
}

/** 16:12: a night turning to day and back to night, the sun and the moon
 *  each crossing on their arc, the stars coming and going. */
export function DayNight({ t }: { t: number }) {
  const len = 165;
  const day = interpolate(
    t,
    [0, 40, 70, 110, 140, len],
    [0, 0.2, 1, 1, 0.2, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );
  const arc = (p: number, r: number) => ({
    x: 540 - r * Math.cos(Math.PI * p),
    y: 1560 - 0.75 * r * Math.sin(Math.PI * p),
  });
  const sun = arc(prog(t, 20, 150, ease.inOut), 640);
  const moon = arc(prog(t, 110, len + 120), 560);
  return (
    <Frame>
      <defs>
        {NIGHT}
        <linearGradient id="n-day" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#3f6db3" />
          <stop offset="0.7" stopColor="#9cc0e6" />
          <stop offset="1" stopColor="#f3d6a4" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#n-night)" />
      <rect width={W} height={H} fill="url(#n-day)" opacity={day} />
      <Stars t={t} seed={30} count={90} opacity={1 - day} maxY={1450} />
      <circle cx={sun.x} cy={sun.y} r={150} fill="#ffe3a6" opacity={0.25} />
      <circle cx={sun.x} cy={sun.y} r={70} fill="#ffe3a6" />
      <g opacity={prog(t, 110, 140)}>
        <circle cx={moon.x} cy={moon.y} r={52} fill="#efe6cf" />
        <circle
          cx={moon.x + 22}
          cy={moon.y - 14}
          r={46}
          fill="#1b2559"
          opacity={1 - day}
        />
      </g>
      <Hills base={1600} fill="#1a2242" seed={11} />
      <Hills base={1700} fill="#121831" seed={17} />
    </Frame>
  );
}

/** One head of cattle, side on, `s` times its drawn size, its head going
 *  down to graze as `graze` goes from 0 to 1. */
function Cow({
  x,
  y,
  s,
  graze,
  flip = false,
}: {
  x: number;
  y: number;
  s: number;
  graze: number;
  flip?: boolean;
}) {
  const hy = 40 + 70 * graze;
  return (
    <g
      transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}
      fill="#1a1d2c"
    >
      <path
        d="M-5 32 Q-22 60 -16 104"
        stroke="#1a1d2c"
        strokeWidth={6}
        fill="none"
      />
      {[16, 46, 168, 196].map((lx) => (
        <rect key={lx} x={lx} y={96} width={18} height={78} rx={6} />
      ))}
      <path d="M0 42 Q0 0 44 0 H186 Q226 0 232 40 V92 Q230 112 208 112 H34 Q0 112 0 80Z" />
      <path
        d={`M214 18 Q246 ${hy - 30} 252 ${hy - 8} L232 ${hy + 6} Q222 ${hy - 20} 206 60Z`}
      />
      <ellipse
        cx={262}
        cy={hy}
        rx={34}
        ry={24}
        transform={`rotate(${20 + 40 * graze} 262 ${hy})`}
      />
      <path
        d={`M246 ${hy - 20} q-6 -18 4 -26`}
        stroke="#1a1d2c"
        strokeWidth={5}
        fill="none"
      />
    </g>
  );
}

/** 16:66: cattle grazing on a hill at first light. */
export function Cattle({ t }: { t: number }) {
  const g = (i: number) => 0.5 + 0.5 * Math.sin(t / (34 + 8 * i) + i * 2);
  return (
    <Frame>
      <defs>
        <linearGradient id="n-first" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#12141d" />
          <stop offset="0.45" stopColor="#2c3a78" />
          <stop offset="0.72" stopColor="#a1809a" />
          <stop offset="0.86" stopColor="#f0bb84" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#n-first)" />
      <circle cx={760} cy={1450} r={300} fill="#ffe8b0" opacity={0.18} />
      <circle cx={760} cy={1450} r={60} fill="#ffe3a6" opacity={0.9} />
      <Hills base={1500} fill="#3c3a5e" seed={5} />
      <path d={`M-100 1600 Q540 1520 1180 1610 V${H} H-100Z`} fill="#26301f" />
      <Cow x={120} y={1440} s={1.1} graze={g(0)} />
      <Cow x={960} y={1470} s={0.95} graze={g(1)} flip />
      <Cow x={470} y={1560} s={1.35} graze={g(2)} />
    </Frame>
  );
}

/** 16:78: a small light that opens out into rings (hearing) and rays
 *  (sight), in the series' gold. */
export function Senses({ t }: { t: number }) {
  const cx = 540;
  const cy = 1430;
  const open = prog(t, 10, 70, ease.out);
  return (
    <Frame>
      <defs>
        {NIGHT}
        <radialGradient id="n-seed">
          <stop offset="0" stopColor={GOLD_LIGHT} stopOpacity="0.9" />
          <stop offset="1" stopColor={GOLD_LIGHT} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="url(#n-night)" />
      <Stars t={t} seed={60} count={50} opacity={0.6} maxY={1800} />
      {Array.from({ length: 16 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 16;
        const len = 420 * open;
        return (
          <line
            key={`ray-${a}`}
            x1={cx + 80 * Math.cos(a)}
            y1={cy + 80 * Math.sin(a)}
            x2={cx + (80 + len) * Math.cos(a)}
            y2={cy + (80 + len) * Math.sin(a)}
            stroke={GOLD}
            strokeWidth={3}
            strokeLinecap="round"
            opacity={0.35}
          />
        );
      })}
      {[0, 1, 2, 3].map((i) => {
        const p = ((t - 20) / 90 + i / 4) % 1;
        return t < 20 ? null : (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={60 + 440 * p}
            fill="none"
            stroke={GOLD_LIGHT}
            strokeWidth={4}
            opacity={0.5 * (1 - p)}
          />
        );
      })}
      <circle
        cx={cx}
        cy={cy}
        r={200 * (0.4 + 0.6 * open)}
        fill="url(#n-seed)"
      />
      <circle cx={cx} cy={cy} r={18 + 10 * open} fill={GOLD_LIGHT} />
    </Frame>
  );
}

/** A mountain ridge across the frame, `amp` high over `base`. */
function ridge(base: number, amp: number, step: number, seed: number) {
  const pts = Array.from({ length: Math.ceil(1600 / step) + 1 }, (_, i) => [
    -260 + i * step,
    base - amp * (0.3 + 0.7 * rand(seed + i)),
  ]);
  return `M${pts.map(([x, y]) => `${x} ${y}`).join("L")} V${H + 100} H-260Z`;
}

const FAR = ridge(1250, 360, 150, 210);
const MID = ridge(1400, 230, 120, 260);
const NEAR = ridge(1600, 140, 200, 320);

/** 16:81: mountains at dusk, drifting slowly, the last light on the far
 *  ridge and the first stars over it. */
export function Range({ t }: { t: number }) {
  const drift = (p: number) => `translate(${-60 * p * prog(t, -10, 220)} 0)`;
  return (
    <Frame>
      <defs>
        <linearGradient id="n-dusk" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0f1220" />
          <stop offset="0.45" stopColor="#2b3270" />
          <stop offset="0.62" stopColor="#8a6a94" />
          <stop offset="0.72" stopColor="#e2a27a" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#n-dusk)" />
      <Stars t={t} seed={90} count={60} opacity={prog(t, 30, 160)} maxY={900} />
      <circle cx={380} cy={1180} r={58} fill="#ffd9a0" opacity={0.85} />
      <g transform={drift(0.3)}>
        <path d={FAR} fill="#4e4475" />
        <path
          d={FAR}
          fill="none"
          stroke="#f3c98f"
          strokeWidth={4}
          opacity={0.45}
        />
      </g>
      <path d={MID} fill="#342f5a" transform={drift(0.6)} />
      <path d={NEAR} fill="#1f2340" transform={drift(1)} />
    </Frame>
  );
}
