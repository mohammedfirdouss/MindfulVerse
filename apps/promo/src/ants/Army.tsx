// The army on the horizon: rank on rank of tiny, even silhouettes with no
// one at their head, banners of light among them, dust rising from the
// march, and birds in formation overhead. Drawn in the far layer's world
// coordinates, centred on the valley's mouth.
import { HY, rand } from "./world";

export interface ArmyState {
  /** How near the army has come, 0 (a line on the horizon) to 1. */
  near: number;
  /** How much it is still marching (the bob of the ranks), 0-1. */
  march: number;
  /** How much dust hangs over it, 0-1. */
  dust: number;
  /** Fades the whole army in. */
  show: number;
}

const MID = 540;
const ROWS = 8;

/** One row of silhouettes as a single path: a rounded body and a head. */
function rowPath(r: number, near: number, march: number, f: number) {
  const scale = 0.7 + 0.9 * near;
  const h = (7 + r * 1.5) * scale;
  const y = HY - 2 + near * 16 + r * (2.6 + 5 * near);
  const half = 180 + 760 * near + r * 34;
  const gap = h * 0.62 + 1.4;
  const w = h * 0.36;
  const head = h * 0.17;
  const n = Math.floor((half * 2) / gap);
  let d = "";
  for (let i = 0; i <= n; i += 1) {
    const x =
      MID -
      half +
      i * gap +
      (r % 2) * (gap / 2) +
      (rand(i * 7 + r) - 0.5) * gap * 0.3;
    const bob = march * Math.abs(Math.sin(f * 0.28 + i * 1.7 + r)) * h * 0.12;
    const top = y - h * 0.78 - bob;
    const foot = y - bob;
    d += `M${x - w / 2} ${foot}V${top + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${top + w / 2}V${foot}Z`;
    const cy = top - head * 1.1;
    d += `M${x - head} ${cy}a${head} ${head} 0 1 0 ${head * 2} 0a${head} ${head} 0 1 0 ${-head * 2} 0Z`;
  }
  return { d, gap, h, half, n, y };
}

/** Rows further back are hazier, taking on the light of the sky. */
const ROW_FILL = [
  "#544a78",
  "#483f6e",
  "#3c3663",
  "#322e59",
  "#29264d",
  "#211f43",
  "#1a1939",
  "#141430",
];

/** Banners of light, carried in the second and fourth rows. */
function Banners({
  r,
  near,
  march,
  f,
}: {
  r: number;
  near: number;
  march: number;
  f: number;
}) {
  const { gap, h, half, n, y } = rowPath(r, near, 0, f);
  const every = 13;
  const items: { key: string; x: number; foot: number }[] = [];
  for (let i = 4 + r; i <= n; i += every) {
    const x = MID - half + i * gap + (r % 2) * (gap / 2);
    const bob = march * Math.abs(Math.sin(f * 0.28 + i * 1.7 + r)) * h * 0.12;
    items.push({ foot: y - bob, key: `banner-${r}-${i}`, x });
  }
  const pole = h * 2.4;
  const fw = h * 1.1;
  const fh = h * 0.6;
  return (
    <g>
      {items.map(({ key, x, foot }, k) => {
        const flap = Math.sin(f / 7 + k * 1.3) * fh * 0.35;
        const top = foot - pole;
        return (
          <g key={key}>
            <circle
              cx={x + fw / 2}
              cy={top + fh / 2}
              r={h * 2.2}
              fill="url(#bannerGlow)"
            />
            <path
              d={`M${x} ${foot}V${top}`}
              stroke="#15152f"
              strokeWidth={Math.max(0.8, h * 0.09)}
            />
            <path
              d={`M${x} ${top}Q${x + fw * 0.5} ${top + flap} ${x + fw} ${top + fh * 0.2 + flap}L${x + fw} ${top + fh + flap * 0.6}Q${x + fw * 0.5} ${top + fh + flap} ${x} ${top + fh}Z`}
              fill="#f6dfa8"
            />
          </g>
        );
      })}
    </g>
  );
}

/** Dust raised by the march, in soft clouds along the horizon. */
function Dust({
  near,
  dust,
  f,
  front,
}: {
  near: number;
  dust: number;
  f: number;
  front: boolean;
}) {
  if (dust <= 0) {
    return null;
  }
  const count = front ? 6 : 9;
  return (
    <g opacity={dust * (front ? 0.55 : 0.85)}>
      {Array.from({ length: count }, (_, k) => {
        const spread = (180 + 760 * near) * 2.1;
        const x =
          MID +
          (k / (count - 1) - 0.5) * spread +
          Math.sin(f / 70 + k * 2) * 26;
        const rise = front ? 0 : 30 + (k % 3) * 22;
        const y = HY - rise * (0.5 + dust) + (front ? 14 + near * 40 : 0);
        return (
          <ellipse
            key={`dust-${front ? "f" : "b"}-${k}`}
            cx={x}
            cy={y}
            rx={front ? 240 : 220 + (k % 2) * 70}
            ry={(front ? 34 : 70 + (k % 3) * 22) * (0.7 + 0.5 * dust)}
            fill="url(#dust)"
          />
        );
      })}
    </g>
  );
}

export function Army({ state, f }: { state: ArmyState; f: number }) {
  if (state.show <= 0) {
    return null;
  }
  const { near, march, dust } = state;
  return (
    <g opacity={state.show}>
      <Dust near={near} dust={dust} f={f} front={false} />
      {Array.from({ length: ROWS }, (_, r) => (
        <g key={`row-${r}`}>
          {r === 1 || r === 4 ? (
            <Banners r={r} near={near} march={march} f={f} />
          ) : null}
          <path d={rowPath(r, near, march, f).d} fill={ROW_FILL[r]} />
        </g>
      ))}
      <Dust near={near} dust={dust} f={f} front />
    </g>
  );
}

// ---- Birds ----

/** A V of birds, the leader at (x, y), flying toward `dir` (1 right). */
export function Flock({
  x,
  y,
  size,
  dir,
  f,
  color,
  count = 11,
  flap = 1,
  opacity = 1,
}: {
  x: number;
  y: number;
  size: number;
  dir: number;
  f: number;
  color: string;
  count?: number;
  flap?: number;
  opacity?: number;
}) {
  let d = "";
  for (let i = 0; i < count; i += 1) {
    const k = Math.ceil(i / 2);
    const side = i % 2 === 0 ? 1 : -1;
    const bx = x - dir * k * 26 * size;
    const by = y + side * k * 15 * size + Math.sin(f / 24 + i) * 3 * size;
    const w = (Math.sin(f * 0.3 * flap + i * 0.9) * 5 - 1) * size;
    const s = 11 * size;
    d += `M${bx - s} ${by - w}Q${bx - s * 0.45} ${by - 3 * size} ${bx} ${by + 1.5 * size}Q${bx + s * 0.45} ${by - 3 * size} ${bx + s} ${by - w}`;
  }
  return (
    <path
      d={d}
      stroke={color}
      strokeWidth={2.4 * size}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
    />
  );
}
