// The gates of Az-Zumar 39:71-73, kept abstract on purpose: arches of shadow
// and of light, and far-off groups of small silhouettes walking towards them.
// No figures at the gates, no fire: the Hell gate is a heavy dark arch with a
// restrained ember glow; the Paradise gate is wide, soft gold light.
import { AbsoluteFill } from "remotion";

import { prog } from "../kit";

const EMBER = "#b8452a";
const GOLD = "#f3d696";
const GOLD_SOFT = "#fff1cf";

/** A deterministic 0..1 value for index `i` (no Math.random in renders). */
const hash = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43_758.5453;
  return s - Math.floor(s);
};

/** The sky and ground behind a gate: near black above, so text on top stays
 *  readable, warming towards the horizon in the gate's own light. */
export function GateWorld({
  tone,
  warmth = 1,
  horizon = 1600,
}: {
  tone: "ember" | "gold";
  warmth?: number;
  horizon?: number;
}) {
  const glow = tone === "ember" ? "122,36,22" : "243,214,150";
  const ground = tone === "ember" ? "#0c0a10" : "#1a1730";
  return (
    <AbsoluteFill style={{ background: "#07080f" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 80% 30% at 50% ${horizon}px, rgba(${glow},${0.42 * warmth}) 0%, rgba(${glow},0) 100%)`,
        }}
      />
      <div
        style={{
          background: `linear-gradient(180deg, ${ground} 0%, #05060b 100%)`,
          height: 1920 - horizon,
          left: 0,
          position: "absolute",
          right: 0,
          top: horizon,
        }}
      />
      <div
        style={{
          background: `radial-gradient(ellipse 50% 60% at 50% 0%, rgba(${glow},${0.22 * warmth}) 0%, rgba(${glow},0) 100%)`,
          height: 1920 - horizon,
          left: 0,
          position: "absolute",
          right: 0,
          top: horizon,
        }}
      />
    </AbsoluteFill>
  );
}

/** The Hell gate: a tall, heavy pointed arch whose doors part on an ember
 *  glow. `open` and `heat` run 0 to 1. Its base sits at (x, y). */
export function DarkGate({
  x,
  y,
  scale = 1,
  open,
  heat,
}: {
  x: number;
  y: number;
  scale?: number;
  open: number;
  heat: number;
}) {
  const leaf = 170 * (1 - open);
  const opening =
    "M-170 0 V-400 C-170 -480 -60 -540 0 -580 C60 -540 170 -480 170 -400 V0Z";
  return (
    <svg
      style={{
        left: x - 400 * scale,
        overflow: "visible",
        position: "absolute",
        top: y - 720 * scale,
      }}
      width={800 * scale}
      height={760 * scale}
      viewBox="-400 -720 800 760"
    >
      <defs>
        <radialGradient id="ember-in" cx="0.5" cy="0.95" r="0.9">
          <stop offset="0" stopColor={EMBER} stopOpacity={0.95 * heat} />
          <stop offset="0.45" stopColor="#5a160e" stopOpacity={0.8 * heat} />
          <stop offset="1" stopColor="#07080f" />
        </radialGradient>
        <radialGradient id="ember-out" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={EMBER} stopOpacity={0.4 * heat * open} />
          <stop offset="1" stopColor={EMBER} stopOpacity="0" />
        </radialGradient>
        <clipPath id="dark-opening">
          <path d={opening} />
        </clipPath>
      </defs>
      {/* Glow spilling onto the ground in front. */}
      <ellipse cx="0" cy="10" rx="380" ry="70" fill="url(#ember-out)" />
      {/* The heavy frame. */}
      <path
        d="M-260 0 V-420 C-260 -540 -100 -640 0 -700 C100 -640 260 -540 260 -420 V0Z"
        fill="#0a0b13"
        stroke="#1d2030"
        strokeWidth="12"
      />
      <path
        d="M-220 0 V-410 C-220 -510 -80 -590 0 -640 C80 -590 220 -510 220 -410 V0"
        fill="none"
        stroke="#161926"
        strokeWidth="8"
      />
      <path d={opening} fill="url(#ember-in)" />
      {/* The doors, drawing apart as `open` rises. */}
      <g clipPath="url(#dark-opening)">
        {[-1, 1].map((side) => (
          <g key={side}>
            <rect
              x={side < 0 ? -170 : 170 - leaf}
              y="-600"
              width={leaf}
              height="600"
              fill="#0d0f19"
              stroke="#1b1e2c"
              strokeWidth="4"
            />
            {[0.25, 0.5, 0.75].map((k) => (
              <path
                key={k}
                d={`M${side < 0 ? -170 : 170 - leaf} ${-600 * k} h${leaf}`}
                stroke="#1b1e2c"
                strokeWidth="10"
              />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}

/** The Paradise gate: wide, low-arched, opening on soft gold light, with a
 *  few quiet rays falling forward. Its base sits at (x, y). */
export function GoldGate({
  x,
  y,
  scale = 1,
  open,
  light,
}: {
  x: number;
  y: number;
  scale?: number;
  open: number;
  light: number;
}) {
  const leaf = 300 * (1 - open);
  const opening = "M-300 0 V-300 C-300 -470 300 -470 300 -300 V0Z";
  return (
    <svg
      style={{
        left: x - 500 * scale,
        overflow: "visible",
        position: "absolute",
        top: y - 620 * scale,
      }}
      width={1000 * scale}
      height={660 * scale}
      viewBox="-500 -620 1000 660"
    >
      <defs>
        <radialGradient id="gold-in" cx="0.5" cy="0.8" r="0.8">
          <stop offset="0" stopColor={GOLD_SOFT} stopOpacity={light} />
          <stop offset="0.6" stopColor={GOLD} stopOpacity={0.85 * light} />
          <stop offset="1" stopColor="#7a6640" stopOpacity={0.6 * light} />
        </radialGradient>
        <linearGradient id="gold-ray" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={GOLD} stopOpacity={0.3 * light * open} />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </linearGradient>
        <clipPath id="gold-opening">
          <path d={opening} />
        </clipPath>
      </defs>
      {/* Light falling forward onto the ground. */}
      <path d="M-300 0 L-480 40 H480 L300 0Z" fill="url(#gold-ray)" />
      <path
        d="M-360 0 V-320 C-360 -540 360 -540 360 -320 V0Z"
        fill="#2a2440"
        stroke="#c9a66b"
        strokeWidth="8"
        opacity="0.95"
      />
      <path d={opening} fill="#141226" />
      <path d={opening} fill="url(#gold-in)" />
      <g clipPath="url(#gold-opening)">
        {[-1, 1].map((side) => (
          <rect
            key={side}
            x={side < 0 ? -300 : 300 - leaf}
            y="-480"
            width={leaf}
            height="480"
            fill="#2f2848"
            stroke="#c9a66b"
            strokeWidth="4"
          />
        ))}
      </g>
    </svg>
  );
}

/** Eight gates of light side by side, lighting one after another from `at`. */
export function EightGates({ t, at, y }: { t: number; at: number; y: number }) {
  const w = 112;
  const gap = 18;
  const x0 = (1080 - (8 * w + 7 * gap)) / 2;
  return (
    <svg
      style={{ left: 0, position: "absolute", top: y - 300 }}
      width="1080"
      height="340"
      viewBox="0 -300 1080 340"
    >
      <defs>
        <linearGradient id="eight-light" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={GOLD_SOFT} />
          <stop offset="1" stopColor={GOLD} />
        </linearGradient>
        <radialGradient id="eight-halo" cx="0.5" cy="0.6" r="0.5">
          <stop offset="0" stopColor={GOLD} stopOpacity="0.35" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
      </defs>
      {Array.from({ length: 8 }, (_, i) => {
        const p = prog(t, at + i * 7, at + i * 7 + 22);
        const gx = x0 + i * (w + gap);
        const arch = `M${gx} 0 V-150 C${gx} -230 ${gx + w} -230 ${gx + w} -150 V0Z`;
        return (
          <g key={gx}>
            <ellipse
              cx={gx + w / 2}
              cy="-110"
              rx={w}
              ry="170"
              fill="url(#eight-halo)"
              opacity={p}
            />
            <path d={arch} fill="#1d1a33" stroke="#c9a66b" strokeWidth="5" />
            <path d={arch} fill="url(#eight-light)" opacity={0.15 + 0.85 * p} />
          </g>
        );
      })}
      <path d="M0 2 H1080" stroke="#c9a66b" strokeWidth="3" opacity="0.4" />
    </svg>
  );
}

/** Far-off groups of small silhouettes (or soft dots) walking towards a point
 *  on the horizon. Each group starts near the bottom edge and shrinks as it
 *  nears (x, y), fading out as it arrives. */
export function Procession({
  t,
  x,
  y,
  color,
  groups = 6,
  per = 7,
  speed = 1 / 420,
  size = 64,
  dots = false,
  fromY = 1900,
}: {
  t: number;
  x: number;
  y: number;
  color: string;
  groups?: number;
  per?: number;
  speed?: number;
  size?: number;
  dots?: boolean;
  fromY?: number;
}) {
  const figures: JSX.Element[] = [];
  for (let g = 0; g < groups; g += 1) {
    const p = (t * speed + g / groups) % 1;
    const startX = 40 + hash(g + 3) * 1000;
    const near = 1 - p;
    const cx = startX + (x - startX) * (1 - near * near);
    const cy = fromY + (y - fromY) * p;
    const k = 1 - 0.82 * p;
    const fade = Math.min(p / 0.08, 1) * Math.min((1 - p) / 0.15, 1);
    for (let j = 0; j < per; j += 1) {
      const dx = (hash(g * 31 + j) - 0.5) * (dots ? 220 : 170) * k;
      const dy = (hash(g * 17 + j + 5) - 0.5) * 50 * k;
      const h = size * k * (0.85 + hash(j + g) * 0.3);
      const bob = Math.sin(t / 5 + j * 1.7) * 1.5 * k;
      const fx = cx + dx;
      const fy = cy + dy + bob;
      figures.push(
        dots ? (
          <circle
            key={`${g}-${j}`}
            cx={fx}
            cy={fy - h * 0.5}
            r={h * 0.1}
            fill={color}
            opacity={fade * 0.85}
          />
        ) : (
          <g key={`${g}-${j}`} opacity={fade}>
            <circle cx={fx} cy={fy - h * 0.86} r={h * 0.13} fill={color} />
            <path
              d={`M${fx - h * 0.17} ${fy} C${fx - h * 0.2} ${fy - h * 0.45} ${fx - h * 0.16} ${fy - h * 0.7} ${fx} ${fy - h * 0.72} C${fx + h * 0.16} ${fy - h * 0.7} ${fx + h * 0.2} ${fy - h * 0.45} ${fx + h * 0.17} ${fy}Z`}
              fill={color}
            />
          </g>
        )
      );
    }
  }
  return (
    <svg
      style={{ left: 0, position: "absolute", top: 0 }}
      width="1080"
      height="1920"
      viewBox="0 0 1080 1920"
    >
      {figures}
    </svg>
  );
}
