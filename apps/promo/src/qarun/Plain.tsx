// Scene 6: wide open land under a soft light, nothing built on it; small
// eight-pointed stars come out one by one low in the sky and over the
// land, never behind the card's words.
import { ease, prog } from "../kit";
import { AT, GOLD, GOLD_LIGHT, rand } from "./world";

const HORIZON = 1380;

/** An eight-pointed star: two squares, one turned an eighth of a turn. */
function Star({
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
      <circle
        cx={x}
        cy={y}
        r={r * 2.4}
        fill={GOLD_LIGHT}
        opacity={0.18}
        filter="url(#l-soft)"
      />
      <path d={square} fill={GOLD} />
      <path d={square} fill={GOLD} transform={`rotate(45 ${x} ${y})`} />
      <circle cx={x} cy={y} r={r * 0.45} fill={GOLD_LIGHT} />
    </g>
  );
}

/** Where the stars sit: below the card (y past 1180) and over the land. */
const STARS = Array.from({ length: 14 }, (_, i) => ({
  at: 30 + i * 26 + 10 * rand(i + 800),
  r: 7 + 7 * rand(i + 810),
  x: 80 + 920 * rand(i + 820),
  y: 1200 + 520 * rand(i + 830),
}));

export function Plain({ f }: { f: number }) {
  const t = f - AT[5];
  const light = prog(t, 0, 200, ease.inOut);
  const drift = prog(t, 0, 540, (x) => x);
  return (
    <div
      style={{
        height: 1920,
        left: 0,
        position: "absolute",
        top: 0,
        transform: `scale(${1.08 - 0.06 * drift})`,
        transformOrigin: "540px 1400px",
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
          <linearGradient id="l-sky" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#12141d" />
            <stop offset="0.45" stopColor="#24306f" />
            <stop offset="0.72" stopColor="#8f86a8" />
          </linearGradient>
          <radialGradient id="l-glow" cx="0.5" cy="0.72" r="0.5">
            <stop offset="0" stopColor="#f3d696" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f3d696" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="l-land" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#4a4a5e" />
            <stop offset="1" stopColor="#1b1d2a" />
          </linearGradient>
          <filter id="l-soft" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="8" />
          </filter>
        </defs>
        <rect x={-200} y={-200} width={1480} height={2320} fill="url(#l-sky)" />
        <rect
          x={-200}
          y={600}
          width={1480}
          height={1100}
          fill="url(#l-glow)"
          opacity={light}
        />
        {/* Long, low folds of open land to the horizon. */}
        <path
          d={`M-200 ${HORIZON} C200 ${HORIZON - 30} 700 ${HORIZON + 20} 1280 ${HORIZON - 20} V2200 H-200Z`}
          fill="url(#l-land)"
        />
        {[1480, 1600, 1760].map((y, i) => (
          <path
            key={y}
            d={`M-200 ${y} C200 ${y - 40 + 20 * i} 700 ${y + 30} 1280 ${y - 30}`}
            fill="none"
            stroke="#5e5e76"
            strokeWidth={3}
            opacity={0.35 + 0.2 * light}
          />
        ))}
        {STARS.map(({ at, r, x, y }) => (
          <Star
            key={`${x}-${y}`}
            x={x}
            y={y}
            r={r}
            opacity={
              prog(t, at, at + 24) * (0.75 + 0.25 * Math.sin(t / 18 + x))
            }
          />
        ))}
      </svg>
    </div>
  );
}
