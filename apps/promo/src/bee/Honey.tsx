// Scenes 3 and 4: she goes through fruit blossom along softly glowing
// paths, stopping at the flowers; then a close-up of honeycomb, its cells
// full of honey in golds and ambers, beads of it on the wax. Then one drop
// falls into still honey, and its ripple becomes small eight-pointed stars.
import { interpolate } from "remotion";

import { ease, prog } from "../kit";
import { Bee, Drop, Star, hexPath } from "./parts";
import { AT, HONEY, rand } from "./world";

type Pt = readonly [number, number];
type Curve = readonly [Pt, Pt, Pt, Pt];

/** A point on a cubic curve at s (0 to 1). */
function on([p0, p1, p2, p3]: Curve, s: number): Pt {
  const u = 1 - s;
  const w = [u * u * u, 3 * u * u * s, 3 * u * s * s, s * s * s];
  return [
    w[0] * p0[0] + w[1] * p1[0] + w[2] * p2[0] + w[3] * p3[0],
    w[0] * p0[1] + w[1] * p1[1] + w[2] * p2[1] + w[3] * p3[1],
  ];
}

const pathOf = ([p0, p1, p2, p3]: Curve) =>
  `M${p0.join(" ")} C${p1.join(" ")} ${p2.join(" ")} ${p3.join(" ")}`;

/** The path she follows, and two more glowing beside it. */
const HER_PATH: Curve = [
  [-120, 1520],
  [300, 1160],
  [720, 1880],
  [1200, 1380],
];
const PATHS: Curve[] = [
  HER_PATH,
  [
    [-100, 1300],
    [400, 1460],
    [800, 1160],
    [1180, 1260],
  ],
  [
    [-100, 1780],
    [350, 1620],
    [750, 1900],
    [1180, 1700],
  ],
];
/** Where on her path she stops at a blossom. */
const STOPS = [0.3, 0.7];

/** Where she is along her path at frame f: on to each blossom and a pause
 *  there, then out to the right. */
const alongAt = (f: number) =>
  interpolate(
    f,
    [
      AT[2] - 10,
      AT[2] + 90,
      AT[2] + 150,
      AT[2] + 250,
      AT[2] + 320,
      AT[2] + 440,
    ],
    [0.02, STOPS[0], STOPS[0], STOPS[1], STOPS[1], 1],
    { easing: ease.inOut, extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

/** Fruit blossom: five pale petals round a gold heart. */
function Blossom({
  x,
  y,
  r,
  turn,
}: {
  x: number;
  y: number;
  r: number;
  turn: number;
}) {
  return (
    <g transform={`rotate(${turn} ${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx={x}
          cy={y - r * 0.55}
          rx={r * 0.42}
          ry={r * 0.6}
          fill="#fbe7ec"
          stroke="#e7b9c6"
          strokeWidth={1.5}
          transform={`rotate(${a} ${x} ${y})`}
        />
      ))}
      <circle cx={x} cy={y} r={r * 0.22} fill="#e6aa3a" />
    </g>
  );
}

/** The branches, and the blossom on them and at her stops. */
const BRANCHES: Curve[] = [
  [
    [-40, 1250],
    [160, 1290],
    [300, 1300],
    [520, 1420],
  ],
  [
    [1120, 1560],
    [900, 1580],
    [760, 1640],
    [560, 1720],
  ],
  [
    [-40, 1840],
    [120, 1780],
    [260, 1760],
    [420, 1690],
  ],
];
const FLOWERS = [
  ...BRANCHES.flatMap((b, i) =>
    [0.35, 0.6, 0.85, 1].map((s, j) => {
      const [x, y] = on(b, s);
      return { r: 26 + 12 * rand(i * 9 + j), x, y: y - 10 };
    })
  ),
  ...STOPS.flatMap((s, i) => {
    const [x, y] = on(HER_PATH, s);
    return [
      { r: 40, x, y: y + 30 },
      { r: 28, x: x - 50, y: y + 60 },
      { r: 30, x: x + 48, y: y + 66 + 10 * i },
    ];
  }),
];

function Orchard({ f }: { f: number }) {
  const s = alongAt(f);
  const [x, y] = on(HER_PATH, s);
  const [ax, ay] = on(HER_PATH, Math.min(1, s + 0.01));
  const moving = Math.abs(ax - x) + Math.abs(ay - y) > 0.5 ? 1 : 0;
  const tilt = moving * Math.max(-16, Math.min(16, (ay - y) * 0.8));
  return (
    <g>
      <defs>
        <linearGradient id="h-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#12141d" />
          <stop offset="0.45" stopColor="#2c3a78" />
          <stop offset="0.75" stopColor="#c9a3a0" />
          <stop offset="1" stopColor="#f0d2a0" />
        </linearGradient>
        <filter id="h-glow" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <rect width={1080} height={2400} fill="url(#h-sky)" />
      <path
        d="M-100 1560 C300 1470 700 1530 1180 1450 V2400 H-100Z"
        fill="#4f6a4a"
        opacity={0.6}
      />
      {PATHS.map((p, i) => (
        <g key={p[0].join(",")}>
          <path
            d={pathOf(p)}
            fill="none"
            stroke="#f6d58e"
            strokeWidth={16}
            opacity={0.45}
            filter="url(#h-glow)"
          />
          <path
            d={pathOf(p)}
            fill="none"
            stroke="#fbe6b4"
            strokeWidth={3}
            opacity={0.55}
          />
          <path
            d={pathOf(p)}
            fill="none"
            stroke="#fff4d6"
            strokeWidth={5}
            strokeLinecap="round"
            pathLength={1000}
            strokeDasharray="70 930"
            strokeDashoffset={-((f * (4 + i) + 300 * i) % 1000)}
          />
        </g>
      ))}
      {BRANCHES.map((b) => (
        <path
          key={b[0].join(",")}
          d={pathOf(b)}
          fill="none"
          stroke="#4a3426"
          strokeWidth={14}
          strokeLinecap="round"
        />
      ))}
      {FLOWERS.map((fl, i) => (
        <Blossom
          key={`${fl.x}-${fl.y}`}
          x={fl.x}
          y={fl.y}
          r={fl.r}
          turn={20 * rand(i + 40) + Math.sin(f / 40 + i)}
        />
      ))}
      <Bee
        x={x + 6 * Math.sin(f / 11)}
        y={y - 20 + 10 * Math.sin(f / 7)}
        size={100}
        f={f}
        tilt={tilt}
      />
    </g>
  );
}

// ---- The comb ----

const R = 40;
const COMB_TOP = 1120;
const COLS = 18;
const ROWS = 11;
/** The comb's lower edge at x: a soft, uneven line. */
const edgeAt = (x: number) => 1560 + 34 * Math.sin(x / 130);

function cellFill(i: number) {
  const pick = rand(i + 500);
  if (pick < 0.1) {
    return { fill: "#3a2410", full: false };
  }
  if (pick < 0.22) {
    return { fill: "#f1dc9c", full: false };
  }
  return {
    fill: HONEY[Math.floor(rand(i + 900) * HONEY.length)],
    full: true,
  };
}

const CELLS = Array.from({ length: ROWS * COLS }, (_, i) => {
  const row = Math.floor(i / COLS);
  const w = R * Math.sqrt(3);
  const x = -20 + (i % COLS) * w + (row % 2) * (w / 2);
  return { ...cellFill(i), x, y: COMB_TOP + row * R * 1.5 };
}).filter(({ x, y }) => y < edgeAt(x) - R * 0.6);

/** Beads hanging from the comb's edge, each a different honey; the middle
 *  one falls. */
const HANGING = [180, 360, 540, 720, 900].map((x, i) => ({
  color: HONEY[i],
  x,
  y: edgeAt(x) + 2,
}));
const FALLER = HANGING[2];
/** Beads on the face of the comb. */
const BEADS = [40, 59, 77, 96, 112, 130].map((i, j) => ({
  color: HONEY[(j + 1) % HONEY.length],
  x: CELLS[i]?.x ?? 0,
  y: (CELLS[i]?.y ?? 0) + 14,
}));

/** The surface of the honey the drop falls into. */
const POOL = 1900;

function Comb({ f }: { f: number }) {
  const t3 = f - AT[3];
  const swell = prog(f, AT[2] + 400, AT[3] + 12, (x) => x);
  const fall = prog(t3, 12, 34, (x) => x * x);
  const dropY = FALLER.y + 6 * swell + (POOL - FALLER.y) * fall;
  const away = prog(f, AT[2] + 700, AT[2] + 800, ease.inOut);
  return (
    <g>
      <defs>
        <linearGradient id="c-pool" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#8a4e16" />
          <stop offset="1" stopColor="#2a1608" />
        </linearGradient>
      </defs>
      <rect y={-400} width={1080} height={3000} fill="#1a1208" />
      <rect y={POOL} width={1080} height={1400} fill="url(#c-pool)" />
      <path
        d={`M0 ${POOL} H1080`}
        stroke="#f4d27a"
        strokeWidth={3}
        opacity={0.35}
      />
      {CELLS.map(({ fill, full, x, y }) => (
        <g key={`${x}-${y}`}>
          <path
            d={hexPath(x, y, R - 3)}
            fill={fill}
            stroke="#e9c870"
            strokeWidth={6}
          />
          {full ? (
            <ellipse
              cx={x - 10}
              cy={y - 12}
              rx={9}
              ry={5}
              fill="#fff3cf"
              opacity={0.35}
            />
          ) : null}
        </g>
      ))}
      {BEADS.map((b, i) => (
        <Drop
          key={b.x}
          x={b.x}
          y={b.y}
          r={10 + 3 * Math.sin(f / 30 + i)}
          color={b.color}
        />
      ))}
      {HANGING.map((h, i) =>
        h === FALLER ? null : (
          <Drop
            key={h.x}
            x={h.x}
            y={h.y + 16 + 4 * Math.sin(f / 40 + i)}
            r={14}
            color={h.color}
            stretch={1.3}
          />
        )
      )}
      {fall < 1 ? (
        <Drop
          x={FALLER.x}
          y={dropY + 18}
          r={15 + 3 * swell}
          color={FALLER.color}
          stretch={1.2 + 0.4 * swell - 0.5 * fall}
        />
      ) : null}
      <Ripple t={t3 - 34} />
      <Bee
        x={820 + 380 * away + 6 * Math.sin(f / 11)}
        y={1230 - 120 * away + 10 * Math.sin(f / 7)}
        size={84}
        f={f}
        tilt={-10 * away}
      />
    </g>
  );
}

/** Rings out from where the drop met the honey, and stars rising where
 *  they pass. */
function Ripple({ t }: { t: number }) {
  if (t < 0) {
    return null;
  }
  return (
    <g>
      {[0, 1, 2].map((i) => {
        const rx = Math.max(0, (t - 8 * i) * 7);
        return (
          <ellipse
            key={i}
            cx={540}
            cy={POOL}
            rx={rx}
            ry={rx * 0.26}
            fill="none"
            stroke="#f4d27a"
            strokeWidth={4}
            opacity={rx > 0 ? 0.7 * (1 - prog(t, 8 * i + 10, 8 * i + 70)) : 0}
          />
        );
      })}
      {Array.from({ length: 14 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 14 + 0.3;
        const rx = 140 + 260 * rand(i + 70);
        const at = 4 + rx / 9;
        const up = prog(t, at, at + 60);
        return (
          <Star
            key={a}
            x={540 + rx * Math.cos(a)}
            y={POOL + rx * 0.26 * Math.sin(a) - 70 * up - 20}
            r={12 + 10 * rand(i + 90)}
            opacity={prog(t, at, at + 12)}
          />
        );
      })}
    </g>
  );
}

export function Honey({ f }: { f: number }) {
  const into = prog(f, AT[2] + 400, AT[2] + 470, ease.inOut);
  const down = prog(f, AT[3] - 20, AT[3] + 30, ease.inOut);
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{ left: 0, position: "absolute", top: 0 }}
    >
      {into < 1 ? (
        <g
          opacity={1 - into}
          transform={`translate(540 1450) scale(${1 + 0.3 * into}) translate(-540 -1450)`}
        >
          <Orchard f={f} />
        </g>
      ) : null}
      {into > 0 ? (
        <g
          opacity={into}
          transform={`translate(540 1400) scale(${1.12 - 0.12 * into}) translate(-540 ${-1400 - 760 * down})`}
        >
          <Comb f={f} />
        </g>
      ) : null}
    </svg>
  );
}
