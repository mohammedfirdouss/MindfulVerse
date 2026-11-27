// The two gardens at dusk, seen from the path in front of them: rows of
// vines on trellises receding to the horizon on either side, palms around
// them, crops along a river that runs between them and under the path. The
// two men walk the path. Overnight the gardens are ruined: the vines wither
// and fall on their trellises, the palms droop and the crops lie flat.
// Everything is a function of the global frame, so it runs on unbroken
// under the scenes' text.
import { Easing, interpolate, interpolateColors } from "remotion";

import { ease, prog } from "../kit";
import { Character } from "../sitwith/Character";
import { AT, FRIEND, HY, PATH_Y, R34, R35, R39, RICH, rand } from "./world";

// ---- Camera ----

/** A camera key: frame, zoom, and the world x held at the frame's centre. */
type Key = readonly [frame: number, s: number, x: number];

const KEYS: Key[] = [
  [0, 1.22, 540],
  [AT[1], 1.12, 540],
  [AT[1] + 90, 1, 540],
  [AT[2], 1.02, 540],
  [AT[2] + 60, 1.06, 500],
  [AT[3], 1.08, 500],
  [AT[3] + 70, 1.12, 420],
  [AT[4], 1.14, 420],
  [AT[4] + 70, 1.1, 600],
  [AT[5], 1.12, 600],
  [AT[6], 1.04, 540],
  [AT[7], 1, 540],
  [AT[7] + 80, 1.12, 460],
  [AT[8], 1.18, 460],
];

/** Every camera move holds its focus on the path, where the men stand. */
const FOCUS_Y = 1500;

/** The camera at frame f, its x kept where the frame never shows past the
 *  world's edges. */
function camAt(f: number) {
  const frames = KEYS.map(([at]) => at);
  const opts = {
    easing: ease.inOut,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  } as const;
  const s = interpolate(
    f,
    frames,
    KEYS.map(([, zoom]) => zoom),
    opts
  );
  const x = interpolate(
    f,
    frames,
    KEYS.map((key) => key[2]),
    opts
  );
  const edge = 540 / s;
  return { s, x: Math.min(Math.max(x, edge), 1080 - edge) };
}

// ---- The ruin ----

/** 0 while the gardens stand, 1 once they lie ruined: overnight, through
 *  scene 7. */
export const ruinAt = (f: number) =>
  prog(f, AT[6] + 10, AT[6] + 130, Easing.inOut(Easing.cubic));

/** How dark the night of the ruin is: in with scene 7, back to a grey dawn
 *  for 18:42. */
const nightAt = (f: number) =>
  prog(f, AT[6] - 10, AT[6] + 50) *
  (1 - 0.55 * prog(f, AT[7] - 10, AT[7] + 60));

const LEAF = ["#4f8a57", "#6b4a2c"] as const;
const LEAF_LIGHT = ["#7fb06a", "#8a6a3a"] as const;
const PALM = ["#2f6146", "#4e3a26"] as const;
const CROP = ["#c8b46a", "#5e4a30"] as const;
const leaf = (r: number) => interpolateColors(r, [0, 1], [...LEAF]);
const leafLight = (r: number) => interpolateColors(r, [0, 1], [...LEAF_LIGHT]);

// ---- Layout ----

/** The near edge of the gardens, where the path begins. */
const NEAR = 1640;
/** A row's depth d (0 at the horizon, 1 at the near edge) to its y. */
const rowY = (d: number) => HY + (NEAR - HY) * d ** 1.7;
/** Half the river's width at y. */
const riverHalf = (y: number) => 16 + 150 * ((y - HY) / (NEAR - HY));
const DEPTHS = [0.08, 0.2, 0.34, 0.5, 0.68, 0.86, 1];

/** One row of vines on a trellis, from x `a` to x `b` at depth d. */
function VineRow({
  a,
  b,
  d,
  f,
  r,
  seed,
}: {
  a: number;
  b: number;
  d: number;
  f: number;
  r: number;
  seed: number;
}) {
  const y = rowY(d);
  const h = 18 + 150 * d;
  const posts = Math.max(3, Math.round(Math.abs(b - a) / (60 + 90 * d)));
  const xs = Array.from(
    { length: posts + 1 },
    (_, i) => a + ((b - a) * i) / posts
  );
  // Ruined, the trellis leans and lies down, the wire sagging to the ground.
  const lean = r * (55 + 25 * rand(seed));
  const fall = Math.sin((lean * Math.PI) / 180);
  const top = y - h * Math.cos((lean * Math.PI) / 180);
  const dx = h * fall * (seed % 2 === 0 ? 1 : -1) * 0.6;
  const sway = Math.sin(f / 34 + seed) * 3 * d * (1 - r);
  const blob = 10 + 46 * d;
  const leaves = Array.from({ length: posts * 3 }, (_, i) => i);
  return (
    <g>
      {/* Posts and the wire. */}
      <g stroke="#3a2a22" strokeLinecap="round" strokeWidth={2 + 7 * d}>
        {xs.map((x) => (
          <line key={x} x1={x} y1={y} x2={x + dx} y2={top} />
        ))}
        <line
          x1={a + dx}
          y1={top}
          x2={b + dx}
          y2={top}
          strokeWidth={1 + 3 * d}
        />
      </g>
      {/* The canopy along the wire: full and green, then withered, thinned
       *  and fallen. */}
      {leaves.map((i) => {
        const p = (i + 0.5) / leaves.length;
        const x = a + (b - a) * p + dx;
        const k = rand(seed * 31 + i);
        const gone = r * (0.35 + 0.6 * k);
        const drop = gone * (top - y) * -0.9;
        return (
          <g key={i}>
            <ellipse
              cx={x + sway * (k - 0.5) * 2}
              cy={top - blob * 0.25 + drop + (k - 0.5) * blob * 0.4}
              rx={blob * (0.8 + 0.5 * k) * (1 - 0.45 * gone)}
              ry={blob * (0.6 + 0.3 * k) * (1 - 0.55 * gone)}
              fill={i % 3 === 0 ? leafLight(r) : leaf(r)}
              opacity={0.95 - 0.25 * gone}
            />
            {/* Grapes hang under the leaves while the vines stand. */}
            {i % 2 === 0 && d > 0.25 && r < 0.6 ? (
              <g opacity={1 - prog(r, 0.05, 0.5)}>
                {[0, 1, 2, 3, 4].map((g) => (
                  <circle
                    key={g}
                    cx={x + ((g % 2) - 0.5) * blob * 0.18}
                    cy={top + blob * (0.35 + g * 0.12)}
                    r={blob * 0.1}
                    fill="#5d3a78"
                  />
                ))}
              </g>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

/** A palm at (x, y), `h` tall; ruined, its fronds hang down and brown. */
function Palm({
  x,
  y,
  h,
  f,
  r,
  seed,
}: {
  x: number;
  y: number;
  h: number;
  f: number;
  r: number;
  seed: number;
}) {
  const bend = (rand(seed) - 0.5) * h * 0.18;
  const tx = x + bend;
  const ty = y - h;
  const sway = Math.sin(f / 40 + seed) * 4 * (1 - r);
  const fronds = 8;
  const color = interpolateColors(r, [0, 1], [...PALM]);
  return (
    <g>
      <path
        d={`M${x - h * 0.03} ${y} Q${x + bend * 0.2} ${y - h * 0.5} ${tx} ${ty} L${tx + h * 0.02} ${ty} Q${x + bend * 0.2 + h * 0.04} ${y - h * 0.5} ${x + h * 0.03} ${y}Z`}
        fill="#4a3426"
      />
      {Array.from({ length: fronds }, (_, i) => {
        const side = i < fronds / 2 ? -1 : 1;
        const k = (i % (fronds / 2)) / (fronds / 2 - 1);
        const up = 40 - 70 * k;
        const angle = up - r * (70 + 20 * k);
        const len = h * (0.38 + 0.08 * rand(seed + i));
        const rad = (angle * Math.PI) / 180;
        const ex = tx + side * len * Math.cos(rad) + sway;
        const ey = ty - len * Math.sin(rad);
        const mx = tx + side * len * 0.55 * Math.cos(rad + 0.25);
        const my = ty - len * 0.55 * Math.sin(rad + 0.25) - len * 0.12;
        return (
          <path
            key={i}
            d={`M${tx} ${ty} Q${mx} ${my} ${ex} ${ey}`}
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeWidth={Math.max(3, h * 0.045)}
          />
        );
      })}
    </g>
  );
}

/** The crops along both banks: stalks standing, then lying flat. */
function Crops({ f, r }: { f: number; r: number }) {
  const color = interpolateColors(r, [0, 1], [...CROP]);
  const rows = 26;
  return (
    <g stroke={color} strokeLinecap="round">
      {Array.from({ length: rows }, (_, i) => {
        const d = (i + 1) / rows;
        const y = rowY(d);
        const half = riverHalf(y);
        const h = (6 + 46 * d) * (1 - 0.8 * r);
        const w = 1 + 3 * d;
        const lean = Math.sin(f / 26 + i) * 2 * d + r * 10 * d;
        return [-1, 1].map((side) =>
          [0, 1, 2, 3].map((j) => {
            const x = 540 + side * (half + 8 + j * (5 + 14 * d));
            return (
              <line
                key={`${i}-${side}-${j}`}
                x1={x}
                y1={y}
                x2={x + lean + side * r * h}
                y2={y - h}
                strokeWidth={w}
              />
            );
          })
        );
      })}
    </g>
  );
}

// ---- The gardens ----

function Land({ f }: { f: number }) {
  const r = ruinAt(f);
  const night = nightAt(f);
  const shimmer = (i: number) => 0.3 + 0.2 * Math.sin(f / 12 + i * 1.7);
  // The rows from far to near, each side up to the river's bank.
  const rows = DEPTHS.map((d, i) => {
    const y = rowY(d);
    const bank = riverHalf(y) + 30 + 50 * d;
    return (
      <g key={d}>
        <VineRow a={-20} b={540 - bank} d={d} f={f} r={r} seed={i * 2} />
        <VineRow a={540 + bank} b={1100} d={d} f={f} r={r} seed={i * 2 + 1} />
      </g>
    );
  });
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{ left: 0, position: "absolute", top: 0 }}
    >
      <defs>
        <linearGradient id="g-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0c1030" />
          <stop offset="0.5" stopColor="#151c4c" />
          <stop offset="0.78" stopColor="#24306f" />
          <stop offset="0.9" stopColor="#5d5590" />
          <stop offset="0.96" stopColor="#c98f80" />
          <stop offset="1" stopColor="#efb58c" />
        </linearGradient>
        <linearGradient id="g-night" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#05060c" />
          <stop offset="0.6" stopColor="#141628" />
          <stop offset="1" stopColor="#1d1f33" />
        </linearGradient>
        <linearGradient id="g-river" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f3c99a" />
          <stop offset="0.35" stopColor="#6d6aa8" />
          <stop offset="1" stopColor="#2a3170" />
        </linearGradient>
        <linearGradient id="g-ground" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2b2a4a" />
          <stop offset="1" stopColor="#1a1830" />
        </linearGradient>
        <radialGradient id="g-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f7c98f" stopOpacity="0.7" />
          <stop offset="0.5" stopColor="#efb58c" stopOpacity="0.2" />
          <stop offset="1" stopColor="#efb58c" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sky, sun and far hills. */}
      <rect width={1080} height={HY + 10} fill="url(#g-sky)" />
      <ellipse cx={540} cy={HY} rx={520} ry={260} fill="url(#g-sun)" />
      <path
        d={`M0 ${HY - 40} C180 ${HY - 90} 300 ${HY - 30} 420 ${HY - 50} C560 ${HY - 80} 700 ${HY - 20} 860 ${HY - 60} C960 ${HY - 80} 1040 ${HY - 50} 1080 ${HY - 60} V${HY + 10} H0Z`}
        fill="#36335f"
      />

      {/* The ground of both gardens. */}
      <rect y={HY} width={1080} height={1920 - HY} fill="url(#g-ground)" />

      {/* Distant palms along the far edge, then the river. */}
      {Array.from({ length: 14 }, (_, i) => {
        const x = 30 + i * 78 + (rand(i + 40) - 0.5) * 30;
        if (Math.abs(x - 540) < 40) {
          return null;
        }
        return (
          <Palm
            key={`far-${i}`}
            x={x}
            y={HY + 4}
            h={70 + 30 * rand(i)}
            f={f}
            r={r}
            seed={i + 40}
          />
        );
      })}
      <path
        d={`M${540 - riverHalf(HY)} ${HY} L${540 + riverHalf(HY)} ${HY} L${540 + riverHalf(1920)} 1920 L${540 - riverHalf(1920)} 1920Z`}
        fill="url(#g-river)"
        opacity={1 - 0.4 * r}
      />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const y = rowY((i + 0.5) / 6);
        const w = riverHalf(y) * 0.8;
        return (
          <line
            key={`ripple-${i}`}
            x1={540 - w * 0.6 + Math.sin(f / 20 + i) * w * 0.2}
            x2={540 + w * 0.3 + Math.sin(f / 20 + i) * w * 0.2}
            y1={y}
            y2={y}
            stroke="#fff1d2"
            strokeWidth={1 + 2 * (i / 5)}
            opacity={shimmer(i) * (1 - 0.6 * r)}
          />
        );
      })}

      <Crops f={f} r={r} />
      {rows}

      {/* Palms surrounding the gardens, tall at the sides. */}
      {[
        [40, 1500, 400],
        [150, 1330, 280],
        [1040, 1500, 410],
        [930, 1320, 270],
        [250, 1230, 220],
        [830, 1225, 210],
      ].map(([x, y, h], i) => (
        <Palm key={`palm-${x}`} x={x} y={y} h={h} f={f} r={r} seed={i} />
      ))}

      {/* The path in front, and the river passing under it. */}
      <path
        d={`M0 ${NEAR + 20} C300 ${NEAR} 780 ${NEAR} 1080 ${NEAR + 20} V1920 H0Z`}
        fill="#3b3150"
      />
      <path
        d={`M${540 - riverHalf(NEAR) - 10} ${NEAR + 60} Q540 ${NEAR - 10} ${540 + riverHalf(NEAR) + 10} ${NEAR + 60}`}
        fill="none"
        stroke="#4b4068"
        strokeWidth={10}
      />
      <path
        d={`M0 ${PATH_Y + 40} C300 ${PATH_Y + 20} 780 ${PATH_Y + 20} 1080 ${PATH_Y + 40}`}
        fill="none"
        stroke="#2a2340"
        strokeWidth={4}
        opacity={0.6}
      />

      {/* The night of the ruin, and a cold dawn after it. */}
      <rect
        width={1080}
        height={1920}
        fill="url(#g-night)"
        opacity={night * 0.78}
      />
    </svg>
  );
}

// ---- The two men ----

/** Where in 18:34 he says «أَنَا۠» (I am), and in 18:35 «قَالَ» (he said):
 *  the eighth and sixth words. */
const I_AM = 7;
const HE_SAID = 5;

/** His walk: a slight bob while he moves. */
const bob = (f: number, moving: number) =>
  Math.abs(Math.sin(f / 6)) * 8 * moving;

/** Where each man stands, by scene: they walk in along the path while
 *  18:34 plays; with 18:35 the owner steps up to his vines, chin raised;
 *  his friend answers from the path; overnight both are gone; with 18:42
 *  the owner stands alone in the ruin, wringing his hands. */
function Men({ f }: { f: number }) {
  // Scene 3: walking in.
  const walk = prog(f, AT[2] - 20, AT[2] + 200, ease.out);
  const walking =
    prog(f, AT[2] - 20, AT[2] + 20) * (1 - prog(f, AT[2] + 170, AT[2] + 200));
  // Scene 4: he steps up to his garden.
  const enter = prog(f, AT[3] + 10, AT[3] + 120, ease.inOut);
  const entering =
    prog(f, AT[3] + 10, AT[3] + 30) * (1 - prog(f, AT[3] + 100, AT[3] + 120));
  // The proud sweep of his arm, from "I am wealthier than you" to the end
  // of 18:35's "I do not think this will ever perish".
  const proudAt = AT[2] + R34.starts[I_AM];
  const reach =
    prog(f, proudAt - 6, proudAt + 14, ease.out) *
      (1 - prog(f, AT[3] + 20, AT[3] + 60)) +
    0.6 *
      prog(
        f,
        AT[3] + R35.starts[HE_SAID] - 6,
        AT[3] + R35.starts[HE_SAID] + 14,
        ease.out
      ) *
      (1 - prog(f, AT[4] - 20, AT[4] + 10));
  // His friend turns to answer as 18:39 begins.
  const answer = prog(f, AT[4] + R39.starts[0] - 10, AT[4] + 20, ease.inOut);
  const together =
    prog(f, AT[2] - 20, AT[2] + 10) * (1 - prog(f, AT[6] - 6, AT[6] + 14));
  // Alone in the ruin.
  const alone =
    prog(f, AT[7] - 10, AT[7] + 40) * (1 - prog(f, AT[8] - 10, AT[8] + 8));

  const richX =
    interpolate(walk, [0, 1], [-200, 400]) +
    interpolate(enter, [0, 1], [0, -130]);
  const richY =
    PATH_Y +
    interpolate(enter, [0, 1], [0, -70]) -
    bob(f, Math.max(walking, entering));
  const richScale = interpolate(enter, [0, 1], [0.56, 0.5]);
  const chinUp = -6 * prog(f, AT[2] + 60, AT[2] + 90) - 4 * enter;
  const friendX = interpolate(walk, [0, 1], [-420, 720]);
  const friendY = PATH_Y + 10 - bob(f + 3, walking);
  return (
    <>
      {together > 0 ? (
        <div style={{ opacity: together }}>
          <Character
            look={FRIEND}
            pose="stand"
            x={friendX}
            y={friendY}
            scale={0.54}
            glow={0}
            tilt={4 - 6 * answer}
            t={f}
          />
          <Character
            look={RICH}
            pose="stand"
            x={richX}
            y={richY}
            scale={richScale}
            glow={0}
            tilt={chinUp}
            reach={reach}
            t={f}
          />
        </div>
      ) : null}
      {alone > 0 ? (
        <div style={{ opacity: alone }}>
          <Character
            look={RICH}
            pose="stand"
            x={420}
            y={PATH_Y - 10}
            scale={0.56}
            glow={0}
            tilt={16}
            wring={Math.sin(f / 5) * 7}
            t={f}
          />
        </div>
      ) : null}
    </>
  );
}

/** The gardens and the men under one camera. */
export function Garden({ f }: { f: number }) {
  const { s, x } = camAt(f);
  return (
    <div
      style={{
        height: 1920,
        left: 0,
        position: "absolute",
        top: 0,
        transform: `translate(${540 - x}px, 0) scale(${s})`,
        transformOrigin: `${x}px ${FOCUS_Y}px`,
        width: 1080,
      }}
    >
      <Land f={f} />
      <Men f={f} />
    </div>
  );
}
