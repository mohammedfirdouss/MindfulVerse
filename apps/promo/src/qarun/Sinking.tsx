// Scenes 4 and 5: quiet at dusk before his house, where he stands; the
// ground splits along the front of it, and house and man sink into the
// earth; dust rises and settles, and the ground closes to a scar. Then
// morning on the empty plot, and the crowd's shadows turn and leave.
import { ease, prog } from "../kit";
import { Character } from "../sitwith/Character";
import { Shadow } from "./Figures";
import { AT, GOLD, GOLD_LIGHT, RICH, rand } from "./world";

/** The line the ground splits along; what sinks is cut off below it. */
const SPLIT = 1590;

function House({ f }: { f: number }) {
  const lit = 0.7 + 0.15 * Math.sin(f / 17);
  return (
    <g>
      {/* Towers either side, each with a small dome. */}
      {[250, 830].map((x) => (
        <g key={x}>
          <rect
            x={x - 50}
            y={1060}
            width={100}
            height={SPLIT - 1060}
            fill="#3a3150"
          />
          <path
            d={`M${x - 56} 1062 C${x - 56} 990 ${x + 56} 990 ${x + 56} 1062Z`}
            fill="#4a4066"
          />
          <rect
            x={x - 14}
            y={1120}
            width={28}
            height={50}
            rx={14}
            fill={GOLD_LIGHT}
            opacity={lit}
          />
        </g>
      ))}
      {/* The main hall and its dome. */}
      <rect x={300} y={1160} width={480} height={SPLIT - 1160} fill="#433a5c" />
      <path d="M380 1162 C380 990 700 990 700 1162Z" fill="#544a72" />
      <line
        x1={540}
        y1={1010}
        x2={540}
        y2={960}
        stroke={GOLD}
        strokeWidth={6}
      />
      <circle cx={540} cy={952} r={10} fill={GOLD} />
      <rect
        x={300}
        y={1186}
        width={480}
        height={12}
        fill={GOLD}
        opacity={0.8}
      />
      {/* Arched windows and the door, lit within. */}
      {[360, 450, 630, 720].map((x) => (
        <path
          key={x}
          d={`M${x - 22} 1340 V1262 C${x - 22} 1232 ${x + 22} 1232 ${x + 22} 1262 V1340Z`}
          fill={GOLD_LIGHT}
          opacity={lit}
        />
      ))}
      <path
        d="M500 1590 V1420 C500 1370 580 1370 580 1420 V1590Z"
        fill="#2b2233"
      />
    </g>
  );
}

export function Sinking({ f }: { f: number }) {
  const t = f - AT[3];
  const open = prog(t, 14, 90, ease.out) * (1 - prog(t, 260, 380, ease.inOut));
  const sink = prog(t, 40, 230, (x) => x * x);
  const shake =
    prog(t, 10, 30) * (1 - prog(t, 200, 260)) * Math.sin(t * 1.9) * 6;
  const morning = prog(f, AT[4] - 10, AT[4] + 70, ease.inOut);
  const scar = prog(t, 300, 400);
  // The crowd stand still through the ruin, then turn and go in the morning.
  const turn = prog(f, AT[4] + 10, AT[4] + 40, ease.inOut);
  const leave = prog(f, AT[4] + 30, AT[4] + 100, ease.inOut);
  const chasm = 70 * open;
  return (
    <div
      style={{
        height: 1920,
        left: 0,
        position: "absolute",
        top: 0,
        transform: `translate(${shake}px, ${shake * 0.4}px) scale(1.04)`,
        transformOrigin: "540px 1600px",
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
          <linearGradient id="k-dusk" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#12141d" />
            <stop offset="0.5" stopColor="#3b2f4a" />
            <stop offset="0.62" stopColor="#8a6a5a" />
          </linearGradient>
          <linearGradient id="k-morning" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#24306f" />
            <stop offset="0.42" stopColor="#6f78a8" />
            <stop offset="0.66" stopColor="#d9bf98" />
          </linearGradient>
          <clipPath id="k-above">
            <rect x={-200} y={-200} width={1480} height={SPLIT + 200} />
          </clipPath>
          <filter id="k-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
        </defs>
        <rect
          x={-200}
          y={-200}
          width={1480}
          height={1600}
          fill="url(#k-dusk)"
        />
        <rect
          x={-200}
          y={-200}
          width={1480}
          height={1600}
          fill="url(#k-morning)"
          opacity={morning}
        />
        {/* Low hills behind the plot. */}
        <path
          d="M-200 1330 C100 1270 300 1300 540 1280 C780 1260 960 1300 1280 1270 V1700 H-200Z"
          fill={morning > 0.5 ? "#5a4e66" : "#2a2438"}
          opacity={0.9}
        />
        <rect x={-200} y={1360} width={1480} height={800} fill="#2b2436" />
        <rect
          x={-200}
          y={1360}
          width={1480}
          height={800}
          fill="#6e5e4c"
          opacity={morning * 0.85}
        />
        {/* The house and the man, going down into the earth. */}
        <g clipPath="url(#k-above)">
          <g transform={`translate(0 ${sink * 760})`}>
            <House f={f} />
          </g>
        </g>
        {/* The split in the ground, opening and closing to a scar. */}
        <path
          d={`M120 ${SPLIT} C300 ${SPLIT - chasm * 0.4} 420 ${SPLIT + chasm * 0.3} 540 ${SPLIT - chasm * 0.2} C680 ${SPLIT + chasm * 0.4} 820 ${SPLIT - chasm * 0.3} 960 ${SPLIT} C820 ${SPLIT + chasm} 680 ${SPLIT + chasm * 0.7} 540 ${SPLIT + chasm} C420 ${SPLIT + chasm * 0.6} 300 ${SPLIT + chasm * 0.9} 120 ${SPLIT}Z`}
          fill="#05060b"
        />
        <path
          d={`M120 ${SPLIT} C300 ${SPLIT + 6} 420 ${SPLIT - 4} 540 ${SPLIT + 4} C680 ${SPLIT - 4} 820 ${SPLIT + 6} 960 ${SPLIT}`}
          fill="none"
          stroke="#1a1522"
          strokeWidth={5}
          opacity={scar * (1 - 0.4 * morning)}
        />
        {/* Dust thrown up as he goes down, settling again. */}
        {Array.from({ length: 34 }, (_, i) => {
          const k = rand(i + 300);
          const up = prog(t, 50 + 40 * k, 200 + 60 * k, ease.out);
          const down = prog(t, 220 + 60 * k, 470, ease.inOut);
          const h = (180 + 260 * rand(i + 400)) * up * (1 - 0.8 * down);
          return (
            <circle
              key={i}
              cx={160 + 760 * rand(i + 500) + (k - 0.5) * 120 * up}
              cy={SPLIT - h}
              r={30 + 50 * k}
              fill="#9c8a72"
              opacity={0.5 * up * (1 - down)}
              filter="url(#k-soft)"
            />
          );
        })}
      </svg>
      <div
        style={{
          clipPath: `inset(0 0 ${1920 - SPLIT}px 0)`,
          height: 1920,
          left: 0,
          position: "absolute",
          top: 0,
          width: 1080,
        }}
      >
        <div style={{ transform: `translateY(${sink * 760}px)` }}>
          <Character
            look={RICH}
            pose="stand"
            x={540}
            y={SPLIT + 10}
            scale={0.42}
            glow={0}
            tilt={-8 + 20 * prog(t, 20, 80)}
            t={f}
          />
        </div>
      </div>
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{ left: 0, overflow: "visible", position: "absolute", top: 0 }}
      >
        {Array.from({ length: 6 }, (_, i) => {
          const x = 40 + i * 200 + 40 * rand(i + 60);
          const side = x < 540 ? -1 : 1;
          return (
            <Shadow
              key={x}
              x={x + side * 520 * leave}
              y={2000}
              scale={1.3}
              away={turn}
              opacity={0.9 * (1 - leave)}
            />
          );
        })}
      </svg>
    </div>
  );
}
