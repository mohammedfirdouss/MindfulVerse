// Scenes 1 and 2: night over a city, and the door of his treasure-house,
// rows of heavy keys hanging across it. Four men, faceless and seen from
// behind, strain to lift one of his chests on poles; the keys swing with
// each heave and gold light leaks through the chest's cracks.
import { ease, prog } from "../kit";
import { Character } from "../sitwith/Character";
import { Key } from "./Figures";
import { AT, BEARER, GOLD, GOLD_LIGHT, rand } from "./world";

const GROUND = 1660;
const DOOR = { bottom: GROUND, left: 300, right: 780, spring: 900, top: 720 };
const KEY_ROWS = [930, 1070, 1210, 1350];
const KEYS_PER_ROW = 6;

/** The camera: wide on the city for the title, then down to the men. */
function camAt(f: number) {
  const down = prog(f, AT[1] - 10, AT[1] + 110, ease.inOut);
  return {
    s: 1 + 0.04 * prog(f, 0, AT[1]) + 0.1 * down + 0.04 * prog(f, AT[1], AT[2]),
    y: 1500 + 160 * down,
  };
}

/** How hard the men heave at frame f: 0 at rest, pulses of effort. */
const heaveAt = (f: number) => {
  const on = prog(f, AT[1] + 20, AT[1] + 60);
  return on * (0.5 + 0.5 * Math.sin(f / 11)) ** 3;
};

function Skyline() {
  const blocks = Array.from({ length: 16 }, (_, i) => i);
  return (
    <g fill="#14173a">
      {blocks.map((i) => {
        const x = -40 + i * 74;
        const h = 90 + 130 * rand(i + 3);
        const dome = rand(i + 40) > 0.6;
        return (
          <g key={i}>
            <rect x={x} y={1320 - h} width={70} height={h + 20} />
            {dome ? (
              <path
                d={`M${x + 6} ${1320 - h} C${x + 6} ${1320 - h - 56} ${x + 64} ${1320 - h - 56} ${x + 64} ${1320 - h}Z`}
              />
            ) : null}
            {rand(i + 70) > 0.45 ? (
              <rect
                x={x + 26}
                y={1320 - h + 30}
                width={10}
                height={16}
                rx={3}
                fill={GOLD_LIGHT}
                opacity={0.55}
              />
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

function Door({ f }: { f: number }) {
  const { bottom, left, right, spring, top } = DOOR;
  const mid = (left + right) / 2;
  const arch = `M${left} ${bottom} V${spring} C${left} ${top + 40} ${mid - 120} ${top} ${mid} ${top} C${mid + 120} ${top} ${right} ${top + 40} ${right} ${spring} V${bottom}Z`;
  const heave = heaveAt(f);
  return (
    <g>
      <path d={arch} fill="#3a2a22" stroke="#1e1620" strokeWidth={14} />
      {/* Planks and iron studs. */}
      {[1, 2, 3, 4, 5].map((i) => (
        <line
          key={i}
          x1={left + ((right - left) * i) / 6}
          y1={top + 40}
          x2={left + ((right - left) * i) / 6}
          y2={bottom}
          stroke="#2a1e1a"
          strokeWidth={4}
        />
      ))}
      {/* The bars, and the keys hanging from them. */}
      {KEY_ROWS.map((y, row) => (
        <g key={y}>
          <line
            x1={left + 20}
            y1={y}
            x2={right - 20}
            y2={y}
            stroke="#5a5468"
            strokeLinecap="round"
            strokeWidth={10}
          />
          {Array.from({ length: KEYS_PER_ROW }, (_, i) => {
            const x =
              left + 58 + ((right - left - 116) * i) / (KEYS_PER_ROW - 1);
            const seed = row * 10 + i;
            const swing =
              Math.sin(f / 22 + seed) * 2 +
              Math.sin(f / 7 + seed * 1.7) * 10 * heave;
            return (
              <Key
                key={x}
                x={x}
                y={y + 4}
                len={100 + 18 * rand(seed)}
                swing={swing}
              />
            );
          })}
        </g>
      ))}
      {/* Gold light under the door. */}
      <rect
        x={left + 10}
        y={bottom - 8}
        width={right - left - 20}
        height={8}
        fill={GOLD_LIGHT}
        opacity={0.5 + 0.2 * Math.sin(f / 13)}
      />
    </g>
  );
}

/** The chest on its poles, lifted `lift` (0 to 1) off the ground, with
 *  light through the cracks of its lid. */
function Chest({ f, lift }: { f: number; lift: number }) {
  const sway = Math.sin(f / 9) * 3 * lift;
  const y = 1720 - 60 * lift;
  const flicker = 0.75 + 0.25 * Math.sin(f / 5) * Math.sin(f / 13);
  return (
    <g transform={`rotate(${sway} 540 1540)`}>
      {/* Ropes up to the poles. */}
      <g stroke="#6b5a40" strokeWidth={6}>
        <line x1={440} y1={1540} x2={450} y2={y - 150} />
        <line x1={640} y1={1540} x2={630} y2={y - 150} />
      </g>
      <ellipse
        cx={540}
        cy={y - 110}
        rx={190}
        ry={90}
        fill={GOLD_LIGHT}
        opacity={0.25 * flicker}
        filter="url(#q-blur)"
      />
      <rect
        x={420}
        y={y - 150}
        width={240}
        height={150}
        rx={10}
        fill="#4a3324"
      />
      <path
        d={`M414 ${y - 150} C420 ${y - 200} 660 ${y - 200} 666 ${y - 150}Z`}
        fill="#553a28"
      />
      {/* Iron bands and the cracks the gold shows through. */}
      {[452, 628].map((x) => (
        <rect
          key={x}
          x={x - 8}
          y={y - 186}
          width={16}
          height={186}
          fill="#5a5468"
        />
      ))}
      <g stroke={GOLD_LIGHT} strokeLinecap="round" opacity={flicker}>
        <line x1={428} y1={y - 150} x2={652} y2={y - 150} strokeWidth={5} />
        <path
          d={`M500 ${y - 120} l10 22 l-8 18 l12 26`}
          fill="none"
          strokeWidth={3}
        />
        <path d={`M590 ${y - 140} l-8 30 l10 20`} fill="none" strokeWidth={3} />
      </g>
      <rect x={526} y={y - 120} width={28} height={30} rx={4} fill={GOLD} />
    </g>
  );
}

/** Two men at the front of the poles, two behind, all seen from behind. */
function Bearers({ f }: { f: number }) {
  const show = prog(f, AT[1] - 20, AT[1] + 20);
  if (show === 0) {
    return null;
  }
  const lift = prog(f, AT[1] + 30, AT[1] + 140, ease.inOut);
  const heave = heaveAt(f);
  const sink = 10 * heave;
  const pole = 1530 + sink;
  return (
    <div style={{ opacity: show }}>
      {[
        [380, 1800, 0.4],
        [700, 1800, 0.4],
      ].map(([x, y, s]) => (
        <Character
          key={x}
          look={BEARER}
          pose="back"
          x={x}
          y={y + sink * 0.6}
          scale={s}
          t={f}
        />
      ))}
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{ left: 0, overflow: "visible", position: "absolute", top: 0 }}
      >
        <Chest f={f} lift={lift} />
        <g stroke="#6b5a40" strokeLinecap="round" strokeWidth={16}>
          <line x1={250} y1={pole - 10} x2={830} y2={pole - 10} />
        </g>
      </svg>
      {[
        [300, 1900, 0.48],
        [780, 1900, 0.48],
      ].map(([x, y, s]) => (
        <Character
          key={x}
          look={BEARER}
          pose="back"
          x={x}
          y={y + sink}
          scale={s}
          t={f + 9}
        />
      ))}
    </div>
  );
}

export function Treasury({ f }: { f: number }) {
  const { s, y } = camAt(f);
  return (
    <div
      style={{
        height: 1920,
        left: 0,
        position: "absolute",
        top: 0,
        transform: `scale(${s})`,
        transformOrigin: `540px ${y}px`,
        width: 1080,
      }}
    >
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{ left: 0, overflow: "visible", position: "absolute", top: 0 }}
      >
        <defs>
          <linearGradient id="q-night" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#05060b" />
            <stop offset="0.68" stopColor="#1b2559" />
          </linearGradient>
          <linearGradient id="q-wall" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#1f1b2e" />
            <stop offset="0.5" stopColor="#2e2842" />
            <stop offset="1" stopColor="#1f1b2e" />
          </linearGradient>
          <filter id="q-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="30" />
          </filter>
        </defs>
        <rect
          x={-200}
          y={-200}
          width={1480}
          height={2320}
          fill="url(#q-night)"
        />
        {Array.from({ length: 46 }, (_, i) => (
          <circle
            key={i}
            cx={1080 * rand(i)}
            cy={60 + 1080 * rand(i + 100)}
            r={1.5 + 2 * rand(i + 200)}
            fill="#efe3c4"
            opacity={0.3 + 0.4 * (0.5 + 0.5 * Math.sin(f / 20 + i))}
          />
        ))}
        <Skyline />
        {/* The treasure-house: a high wall with a crenellated top. */}
        <rect
          x={150}
          y={640}
          width={780}
          height={GROUND - 640}
          fill="url(#q-wall)"
        />
        {Array.from({ length: 10 }, (_, i) => (
          <rect
            key={i}
            x={150 + i * 80}
            y={606}
            width={52}
            height={40}
            fill="#2e2842"
          />
        ))}
        {/* Lamps either side of the door. */}
        {[220, 860].map((x) => (
          <g key={x}>
            <ellipse
              cx={x}
              cy={1000}
              rx={110}
              ry={140}
              fill={GOLD_LIGHT}
              opacity={0.16 + 0.04 * Math.sin(f / 9 + x)}
              filter="url(#q-blur)"
            />
            <rect
              x={x - 14}
              y={980}
              width={28}
              height={40}
              rx={8}
              fill={GOLD_LIGHT}
            />
          </g>
        ))}
        <Door f={f} />
        <rect x={-200} y={GROUND} width={1480} height={500} fill="#191626" />
        <rect x={-200} y={GROUND} width={1480} height={10} fill="#2e2842" />
      </svg>
      <Bearers f={f} />
    </div>
  );
}
