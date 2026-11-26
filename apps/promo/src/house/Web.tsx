// The spider's house for "The weakest house": an orb web strung across the
// things on the shelf, woven radial by radial and then ring by ring, which a
// breeze later snaps so it hangs loose; the spider; and the single thread
// it first drops on. All in world coordinates (see House.tsx).

/** Where the web's centre sits, on the face of the phone. */
export const HUB = { x: 540, y: 1380 };

/** Anchor points on the things the web is strung to. */
const ANCHORS = [
  { at: "phone", x: 437, y: 1174 },
  { at: "phone", x: 643, y: 1174 },
  { at: "phone", x: 428, y: 1290 },
  { at: "trophy", x: 774, y: 1294 },
  { at: "trophy", x: 926, y: 1294 },
  { at: "trophy", x: 838, y: 1482 },
  { at: "trophy", x: 766, y: 1562 },
  { at: "shelf", x: 640, y: 1600 },
  { at: "shelf", x: 420, y: 1600 },
  { at: "coins", x: 298, y: 1452 },
  { at: "coins", x: 164, y: 1452 },
] as const;

const angleOf = (p: { x: number; y: number }) =>
  Math.atan2(p.y - HUB.y, p.x - HUB.x);

/** The anchors in the order the spider lays them: clockwise from the top. */
export const RADIALS = [...ANCHORS].sort(
  (a, b) =>
    ((angleOf(a) + Math.PI * 2.5) % (Math.PI * 2)) -
    ((angleOf(b) + Math.PI * 2.5) % (Math.PI * 2))
);
export const RADIAL_COUNT = RADIALS.length;

/** Where each ring crosses the radials, as a fraction of the radial. */
const RINGS = [0.9, 0.81, 0.72, 0.63, 0.54, 0.45, 0.36, 0.27];
export const RING_SEGMENTS = RINGS.length * RADIAL_COUNT;

/** A stable 0-1 value for a pair of indices. */
const hash = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43_758.5453;
  return v - Math.floor(v);
};

export interface WebState {
  /** How far each radial has been laid, 0-1, in RADIALS order. */
  radials: readonly number[];
  /** How many ring segments are drawn (may be fractional). */
  rings: number;
  /** How far each radial has snapped and fallen slack, 0-1. */
  snaps: readonly number[];
  /** Breeze strength, in px of sway. */
  wind: number;
  /** Global frame, for the sway. */
  f: number;
}

interface Pt {
  x: number;
  y: number;
}

const slackOf = (snaps: readonly number[]) =>
  snaps.reduce((a, b) => a + b, 0) / RADIAL_COUNT;

/** A point on radial i at fraction r, with the breeze and any snap. */
function pointOn(s: WebState, i: number, r: number): Pt {
  const a = RADIALS[i];
  const slack = slackOf(s.snaps);
  // The hub sinks as the web loses its anchors.
  const hub = { x: HUB.x + slack * 24, y: HUB.y + slack * 110 };
  // The whole web leans with the breeze; the hub moves most, anchors not
  // at all, with a small ripple between.
  const lean = s.wind * Math.sin(s.f / 9);
  const ripple = s.wind * 0.35 * Math.sin(s.f / 6 + i * 1.1 + r * 4);
  const g = s.snaps[i] ?? 0;
  if (g === 0) {
    const x = a.x + (hub.x - a.x) * (1 - r);
    const y = a.y + (hub.y - a.y) * (1 - r);
    return { x: x + lean * (1 - r) + ripple * r * (1 - r) * 4, y };
  }
  // Snapped: the arm swings down from the hub and shortens as it goes slack.
  const dx = a.x - HUB.x;
  const dy = a.y - HUB.y;
  const len = Math.hypot(dx, dy) * (1 - 0.22 * g);
  const ux = dx / Math.hypot(dx, dy);
  const uy = dy / Math.hypot(dx, dy);
  // Each slack arm swings most of the way down, keeping some of its reach.
  const drop = 0.7 * g;
  const bx = ux * (1 - drop) + Math.sign(ux) * 0.12 * drop;
  const by = uy * (1 - drop) + drop;
  const n = Math.hypot(bx, by);
  return {
    x:
      hub.x +
      lean +
      (bx / n) * len * r +
      s.wind * Math.sin(s.f / 8 + i) * r * g,
    y: hub.y + (by / n) * len * r,
  };
}

const THREAD = "rgba(236,230,214,0.78)";
const GLINT = "rgba(255,246,222,0.95)";

/** A thread between two points, sagging by `sag` px at its middle. */
function strand(p: Pt, q: Pt, sag = 0): string {
  const mx = (p.x + q.x) / 2;
  const my = (p.y + q.y) / 2 + sag;
  return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
}

/** The radials as laid so far, and the broken stubs left at snapped anchors. */
function radialPaths(s: WebState): string[] {
  const out: string[] = [];
  for (const [i, laid] of s.radials.entries()) {
    if (laid <= 0) {
      continue;
    }
    const g = s.snaps[i] ?? 0;
    const reach = g > 0 ? 0.92 * laid : laid;
    const steps = 6;
    let d = "";
    for (let k = 0; k <= steps; k += 1) {
      const p = pointOn(s, i, (reach * k) / steps);
      d += `${k === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }
    out.push(d);
    if (g > 0) {
      // The end left on the anchor, hanging and swaying in the breeze.
      const a = RADIALS[i];
      const hang = 26 + 44 * g;
      const swing = s.wind * 0.8 * Math.sin(s.f / 7 + i);
      out.push(strand(a, { x: a.x + swing, y: a.y + hang }, 4));
    }
  }
  return out;
}

/** The ring segments drawn so far, outer ring first, partial at the tip;
 *  after a snap a few tear away and the rest sag. */
function ringPaths(s: WebState): { d: string[]; tip: Pt | null } {
  const d: string[] = [];
  let tip: Pt | null = null;
  const whole = Math.floor(s.rings);
  for (let n = 0; n < Math.min(Math.ceil(s.rings), RING_SEGMENTS); n += 1) {
    const ring = Math.floor(n / RADIAL_COUNT);
    const i = n % RADIAL_COUNT;
    const j = (i + 1) % RADIAL_COUNT;
    const g = Math.max(s.snaps[i] ?? 0, s.snaps[j] ?? 0);
    const torn = g > 0.35 && hash(i, ring) < 0.4;
    if (torn) {
      continue;
    }
    const r = RINGS[ring];
    const p = pointOn(s, i, r);
    let q = pointOn(s, j, r);
    if (n === whole) {
      const part = s.rings - whole;
      q = { x: p.x + (q.x - p.x) * part, y: p.y + (q.y - p.y) * part };
      tip = q;
    }
    d.push(strand(p, q, g * 26 * r));
  }
  if (tip === null && s.rings > 0 && s.rings < RING_SEGMENTS) {
    const n = whole;
    tip = pointOn(s, n % RADIAL_COUNT, RINGS[Math.floor(n / RADIAL_COUNT)]);
  }
  return { d, tip };
}

/** Where the spider stands while it lays ring segment `rings`. */
export function ringTip(s: WebState): Pt | null {
  return ringPaths(s).tip;
}

/** A point on radial i, as the web stands now. */
export function radialPoint(s: WebState, i: number, r: number): Pt {
  return pointOn(s, i, r);
}

export function Web({ state, glint = 0 }: { state: WebState; glint?: number }) {
  const radials = radialPaths(state);
  const rings = ringPaths(state).d;
  return (
    <g fill="none" strokeLinecap="round">
      {radials.map((d) => (
        <path key={`r${d}`} d={d} stroke={THREAD} strokeWidth={2.4} />
      ))}
      {rings.map((d) => (
        <path key={`g${d}`} d={d} stroke={THREAD} strokeWidth={1.7} />
      ))}
      {glint > 0 ? (
        // Light running along the threads: a dashed overlay that drifts.
        <g opacity={glint}>
          {[...radials, ...rings].map((d) => (
            <path
              key={`l${d}`}
              d={d}
              stroke={GLINT}
              strokeWidth={2.6}
              strokeDasharray="10 120"
              strokeDashoffset={-state.f * 3}
            />
          ))}
        </g>
      ) : null}
    </g>
  );
}

/** The single thread the spider drops on, from above the frame to (x, y),
 *  with a bead of light sliding down it. */
export function DropThread({
  x,
  y,
  shine,
}: {
  x: number;
  y: number;
  shine: number;
}) {
  const bead = y - 160 + ((shine * 900) % 160);
  return (
    <g>
      <defs>
        <linearGradient id="dropLit" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ece6d6" stopOpacity="0.05" />
          <stop offset="0.75" stopColor="#ece6d6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff6de" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id="dropBead">
          <stop offset="0" stopColor="#fff6de" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff6de" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect
        x={x - 1.2}
        y={-400}
        width={2.4}
        height={y + 400}
        fill="url(#dropLit)"
      />
      <circle cx={x} cy={bead} r={22} fill="url(#dropBead)" />
      <circle cx={x} cy={y} r={70} fill="url(#dropBead)" opacity={0.25} />
    </g>
  );
}

const LEG = "#2a2530";
const RIM = "rgba(239,227,196,0.55)";

/** The spider, seen from above, facing `angle` (radians, 0 = up). `walk`
 *  advances its legs. A small dark shape with a pale rim of light. */
export function Spider({
  x,
  y,
  angle = 0,
  walk = 0,
  size = 1,
  opacity = 1,
}: {
  x: number;
  y: number;
  angle?: number;
  walk?: number;
  size?: number;
  opacity?: number;
}) {
  const legs = [0, 1, 2, 3].flatMap((j) =>
    [-1, 1].map((side) => {
      const key = `${j}${side}`;
      const step = Math.sin(walk + j * 1.6 + (side > 0 ? Math.PI : 0)) * 5;
      const hipY = -9 + j * 5;
      const kneeX = side * (24 + (j === 1 || j === 2 ? 4 : 0));
      const kneeY = -22 + j * 12 + step;
      const footX = side * (36 - Math.abs(j - 1.5) * 2);
      const footY = -40 + j * 26 + step * 1.4;
      return {
        d: `M${side * 5} ${hipY}L${kneeX} ${kneeY}L${footX} ${footY}`,
        key,
      };
    })
  );
  return (
    <g
      opacity={opacity}
      transform={`translate(${x} ${y}) rotate(${(angle * 180) / Math.PI}) scale(${size})`}
    >
      {legs.map(({ d, key }) => (
        <path
          key={key}
          d={d}
          fill="none"
          stroke={LEG}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={3.4}
        />
      ))}
      <ellipse
        cx={0}
        cy={-6}
        rx={9.5}
        ry={10}
        fill={LEG}
        stroke={RIM}
        strokeWidth={1.4}
      />
      <ellipse
        cx={0}
        cy={15}
        rx={15}
        ry={19}
        fill={LEG}
        stroke={RIM}
        strokeWidth={1.6}
      />
      <path
        d="M-5 9Q0 4 5 9M-6 17Q0 12 6 17"
        fill="none"
        stroke={RIM}
        strokeWidth={1.2}
        opacity={0.6}
      />
    </g>
  );
}
