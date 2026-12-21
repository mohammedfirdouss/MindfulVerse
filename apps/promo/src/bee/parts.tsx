// What the bee's sets share: the bee herself and her flight, a wild comb
// hanging from a ledge, a bead of honey, and the series' eight-pointed star.
import { useId } from "react";
import { interpolate } from "remotion";

import { ease, prog } from "../kit";
import { GOLD, GOLD_LIGHT } from "./world";

// ---- The bee ----

/** A flight key: frame, x, y, and which way she faces (1 is right). */
export type FlightKey = readonly [
  frame: number,
  x: number,
  y: number,
  facing: 1 | -1,
];

const KEYED = {
  easing: ease.inOut,
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/** Where she is at frame f along her keys: eased between them, with a soft
 *  bob, turning over ten frames when a key faces her the other way, and
 *  tipping her nose with her climb or fall. */
export function flight(keys: readonly FlightKey[], f: number, bob = 1) {
  const frames = keys.map((k) => k[0]);
  const xs = keys.map((k) => k[1]);
  const ys = keys.map((k) => k[2]);
  const at = (g: number) => ({
    x: interpolate(g, frames, xs, KEYED) + 6 * bob * Math.sin(g / 11),
    y: interpolate(g, frames, ys, KEYED) + 12 * bob * Math.sin(g / 7),
  });
  const here = at(f);
  const ahead = at(f + 3);
  let facing: number = keys[0][3];
  for (const [i, key] of keys.entries()) {
    const prev = keys[i - 1]?.[3];
    if (prev !== undefined && prev !== key[3]) {
      facing = prev + (key[3] - prev) * prog(f, key[0] - 5, key[0] + 5);
    }
  }
  const tilt = Math.max(-16, Math.min(16, (ahead.y - here.y) * 2.4));
  return { facing, tilt, x: here.x, y: here.y };
}

/** One wing, swept back from its root at the thorax and turned `angle`
 *  degrees up. */
function Wing({ angle, len }: { angle: number; len: number }) {
  return (
    <ellipse
      cx={-len}
      cy={0}
      rx={len}
      ry={len * 0.38}
      transform={`translate(2 -16) rotate(${angle})`}
    />
  );
}

/** The honeybee, side on, about `size` pixels from head to sting: a striped
 *  gold abdomen, a soft brown thorax, a dark head with no face, and wings
 *  that are a blur of their beat. `light` lays a warm glow behind her. */
export function Bee({
  x,
  y,
  size,
  f,
  facing = 1,
  tilt = 0,
  light = 0,
}: {
  x: number;
  y: number;
  size: number;
  f: number;
  facing?: number;
  tilt?: number;
  light?: number;
}) {
  const id = useId().replaceAll(":", "");
  const k = size / 106;
  const beat = 45 + 30 * Math.sin(f * 2.1);
  return (
    <g
      transform={`translate(${x} ${y}) scale(${k * facing} ${k}) rotate(${tilt})`}
    >
      <defs>
        <linearGradient id={`${id}-b`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f2c662" />
          <stop offset="1" stopColor="#b47422" />
        </linearGradient>
        <radialGradient id={`${id}-l`}>
          <stop offset="0" stopColor="#ffe4a8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe4a8" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-c`}>
          <ellipse cx={-30} cy={6} rx={34} ry={21} />
        </clipPath>
        <filter id={`${id}-w`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
      </defs>
      {light > 0 ? (
        <circle r={150} fill={`url(#${id}-l)`} opacity={light} />
      ) : null}
      {/* Legs, hanging under her as she flies. */}
      <g stroke="#2a1c12" strokeWidth={2.6} strokeLinecap="round" fill="none">
        <path d="M2 12 Q0 26 -8 34" />
        <path d="M10 13 Q12 27 6 37" />
        <path d="M-6 12 Q-14 24 -24 30" />
      </g>
      <g transform="rotate(12 -8 4)">
        <ellipse cx={-30} cy={6} rx={34} ry={21} fill={`url(#${id}-b)`} />
        <g clipPath={`url(#${id}-c)`} fill="#3a2614">
          {[-52, -38, -24].map((bx) => (
            <rect key={bx} x={bx} y={-20} width={8} height={50} rx={3} />
          ))}
        </g>
        <path d="M-63 7 L-72 10 L-62 12Z" fill="#3a2614" />
      </g>
      <circle
        cx={8}
        cy={-2}
        r={18}
        fill="#6b4520"
        stroke="#d9a54e"
        strokeWidth={3}
        strokeOpacity={0.55}
      />
      <circle cx={31} cy={2} r={12} fill="#2a1c12" />
      <ellipse cx={34} cy={-3} rx={5} ry={3} fill="#5a4636" opacity={0.6} />
      <g stroke="#2a1c12" strokeWidth={2.2} strokeLinecap="round" fill="none">
        <path d="M34 -8 Q40 -22 52 -24" />
        <path d="M30 -9 Q33 -24 44 -30" />
      </g>
      {/* The wings: the whole sweep of the beat as a soft blur, and the
          wing where it is now, a little firmer. */}
      <g fill="#eef1ff" filter={`url(#${id}-w)`}>
        {[18, 38, 58, 78].map((a) => (
          <g key={a} opacity={0.2}>
            <Wing angle={a} len={30} />
            <Wing angle={a - 14} len={22} />
          </g>
        ))}
      </g>
      <g fill="#f6f7ff" stroke="#ffffff" strokeOpacity={0.5} opacity={0.45}>
        <Wing angle={beat} len={30} />
        <Wing angle={beat - 14} len={22} />
      </g>
    </g>
  );
}

// ---- Honey ----

/** A wild comb, hanging in a tongue from (x, y), `w` wide and `h` long,
 *  with its cells faint in the wax. */
export function Comb({
  x,
  y,
  w,
  h,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  const id = useId().replaceAll(":", "");
  const shape = `M${x - w / 2} ${y} C${x - w / 2} ${y + h * 0.7} ${x - w * 0.3} ${y + h} ${x} ${y + h} C${x + w * 0.3} ${y + h} ${x + w / 2} ${y + h * 0.7} ${x + w / 2} ${y}Z`;
  const cells: [number, number][] = [];
  for (let row = 0; row * 11 < h; row += 1) {
    for (let col = -1; col * 12 < w + 12; col += 1) {
      cells.push([x - w / 2 + col * 12 + (row % 2) * 6, y + 8 + row * 11]);
    }
  }
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ecb64c" />
          <stop offset="1" stopColor="#9c5c1a" />
        </linearGradient>
        <clipPath id={`${id}-c`}>
          <path d={shape} />
        </clipPath>
      </defs>
      <path d={shape} fill={`url(#${id}-g)`} />
      <g
        clipPath={`url(#${id}-c)`}
        fill="none"
        stroke="#6e3e10"
        strokeWidth={1.4}
        opacity={0.45}
      >
        {cells.map(([cx, cy]) => (
          <path key={`${cx}-${cy}`} d={hexPath(cx, cy, 6.5)} />
        ))}
      </g>
      <rect
        x={x - w / 2 - 4}
        y={y - 4}
        width={w + 8}
        height={8}
        rx={4}
        fill="#4a3018"
      />
    </g>
  );
}

/** A pointy-topped hexagon of radius r around (x, y). */
export function hexPath(x: number, y: number, r: number) {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
  });
  return `M${pts.join("L")}Z`;
}

/** A bead of honey of radius r, round at the bottom (x, y) and drawn to a
 *  point above, with a glint of light. */
export function Drop({
  x,
  y,
  r,
  color,
  stretch = 1,
}: {
  x: number;
  y: number;
  r: number;
  color: string;
  stretch?: number;
}) {
  const top = y - r * 2.2 * stretch;
  return (
    <g>
      <path
        d={`M${x} ${top} C${x + 0.35 * r} ${y - 1.3 * r} ${x + r} ${y - 0.7 * r} ${x + r} ${y} A${r} ${r} 0 0 1 ${x - r} ${y} C${x - r} ${y - 0.7 * r} ${x - 0.35 * r} ${y - 1.3 * r} ${x} ${top}Z`}
        fill={color}
        stroke="#3a1c08"
        strokeOpacity={0.35}
        strokeWidth={1.5}
      />
      <ellipse
        cx={x - r * 0.38}
        cy={y - r * 0.35}
        rx={r * 0.18}
        ry={r * 0.32}
        fill="#fff6dc"
        opacity={0.75}
        transform={`rotate(20 ${x - r * 0.38} ${y - r * 0.35})`}
      />
    </g>
  );
}

// ---- The star ----

/** An eight-pointed star: two squares, one turned an eighth of a turn. */
export function Star({
  x,
  y,
  r,
  opacity,
}: {
  x: number;
  y: number;
  r: number;
  opacity: number;
}) {
  const square = `M${x - r} ${y - r} H${x + r} V${y + r} H${x - r}Z`;
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={r * 1.7} fill={GOLD_LIGHT} opacity={0.12} />
      <path d={square} fill={GOLD_LIGHT} />
      <path d={square} fill={GOLD_LIGHT} transform={`rotate(45 ${x} ${y})`} />
      <circle cx={x} cy={y} r={r * 0.45} fill={GOLD} />
    </g>
  );
}
