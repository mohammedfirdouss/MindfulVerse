// Scene 3: he goes out before his people at midday. A long parade crosses
// the frame on the road: he rides at its head, faceless, chin raised;
// riders in silk follow with banners, and a packhorse with chests of gold.
// The crowd are shadows on both sides of the road, leaning in to look.
import { ease, prog } from "../kit";
import type { Look } from "../sitwith/Character";
import { Horse, Rider, Shadow } from "./Figures";
import { AT, GOLD, GOLD_LIGHT, RICH, rand } from "./world";

const ROAD = 1560;
const GAP = 250;

/** The riders behind him, in silk. */
const SILK: { cloth: string; look: Look }[] = [
  {
    cloth: "#2a3a8c",
    look: {
      cap: "#e9e3d4",
      robe: "#2a3a8c",
      robeShade: "#1b2559",
      skin: "#6b4026",
      trim: GOLD_LIGHT,
    },
  },
  {
    cloth: "#7a2e3e",
    look: {
      cap: "#e9e3d4",
      robe: "#7a2e3e",
      robeShade: "#521d2a",
      skin: "#7a4b2e",
      trim: GOLD_LIGHT,
    },
  },
  {
    cloth: "#5a6b58",
    look: {
      cap: "#e9e3d4",
      robe: "#7d8f7a",
      robeShade: "#5a6b58",
      skin: "#5c3820",
      trim: GOLD_LIGHT,
    },
  },
];

/** A silk banner on a pole held up from (x, y), its cloth rippling. */
function Banner({
  x,
  y,
  f,
  color,
}: {
  x: number;
  y: number;
  f: number;
  color: string;
}) {
  const top = y - 230;
  const wave = (k: number) => Math.sin(f / 8 - k * 1.3) * 10 * k;
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={top} stroke="#6b5a40" strokeWidth={7} />
      <path
        d={`M${x} ${top + 6} C${x - 40} ${top + wave(1)} ${x - 80} ${top + 10 + wave(2)} ${x - 130} ${top + 20 + wave(3)} L${x - 130} ${top + 70 + wave(3)} C${x - 80} ${top + 64 + wave(2)} ${x - 40} ${top + 54 + wave(1)} ${x} ${top + 60}Z`}
        fill={color}
      />
      <circle cx={x} cy={top - 6} r={9} fill={GOLD} />
    </g>
  );
}

/** Chests of gold strapped on a packhorse, glinting. */
function Chests({ x, f }: { x: number; f: number }) {
  return (
    <g>
      {[-60, 10].map((dx, i) => (
        <g key={dx}>
          <rect
            x={x + dx}
            y={ROAD - 270 - i * 20}
            width={66}
            height={52}
            rx={6}
            fill="#4a3324"
          />
          <rect
            x={x + dx + 4}
            y={ROAD - 272 - i * 20}
            width={58}
            height={10}
            fill={GOLD}
          />
          <circle
            cx={x + dx + 20 + 20 * i}
            cy={ROAD - 272 - i * 20}
            r={4 + 3 * Math.max(0, Math.sin(f / 6 + i * 2))}
            fill="#fff8e6"
          />
        </g>
      ))}
    </g>
  );
}

/** The crowd on both sides of the road, leaning in more as he passes. */
function Crowd({ f, lean }: { f: number; lean: number }) {
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => {
        const x = 40 + i * 125 + 20 * rand(i);
        return (
          <Shadow
            key={`far-${x}`}
            x={x}
            y={1330}
            scale={0.36 + 0.04 * rand(i + 9)}
            lean={
              (lean * 8 + Math.sin(f / 30 + i) * 2) * (x < 540 ? 1 : -1) * 0.6
            }
            opacity={0.45}
          />
        );
      })}
    </>
  );
}

export function Parade({ f }: { f: number }) {
  const t = f - AT[2];
  // The head of the parade comes in from the left and crosses to the right.
  const head = -160 + 1060 * prog(t, 0, 640, (x) => x);
  const phase = t / 6;
  const lean = prog(t, 40, 200, ease.inOut);
  const pan = 1.06 - 0.04 * prog(t, 0, 640, ease.inOut);
  return (
    <div
      style={{
        height: 1920,
        left: 0,
        position: "absolute",
        top: 0,
        transform: `scale(${pan})`,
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
          <linearGradient id="p-sky" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#3b4a8a" />
            <stop offset="0.55" stopColor="#c7b8a0" />
            <stop offset="0.66" stopColor="#efdcae" />
          </linearGradient>
          <linearGradient id="p-sand" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#c9a66b" />
            <stop offset="1" stopColor="#8a6a40" />
          </linearGradient>
        </defs>
        <rect x={-200} y={-200} width={1480} height={1460} fill="url(#p-sky)" />
        {/* The city's walls far off in the haze. */}
        <path
          d="M-200 1260 V1200 H120 V1160 H200 V1190 H420 V1140 C440 1100 500 1100 520 1140 V1190 H760 V1170 H860 V1200 H1280 V1260Z"
          fill="#b9a27a"
          opacity={0.8}
        />
        <rect x={-200} y={1250} width={1480} height={900} fill="url(#p-sand)" />
        <rect
          x={-200}
          y={ROAD - 70}
          width={1480}
          height={110}
          fill="#d8bb85"
          opacity={0.6}
        />
        <Crowd f={f} lean={lean} />
        {/* The riders in silk, from the back of the line forward. */}
        {SILK.map(({ cloth, look }, i) => {
          const x = head - GAP * (SILK.length - i + 1);
          return (
            <g key={cloth}>
              <Horse
                x={x}
                y={ROAD}
                scale={0.85}
                phase={phase + i}
                coat="#6b4a32"
                cloth={cloth}
              />
              <Rider
                x={x}
                y={ROAD}
                scale={0.85}
                phase={phase + i}
                look={look}
              />
              <Banner x={x + 50} y={ROAD - 240} f={f + i * 9} color={cloth} />
            </g>
          );
        })}
        <Horse
          x={head - GAP}
          y={ROAD}
          scale={0.85}
          phase={phase + 2.5}
          coat="#8a6a4a"
          cloth="#4a3324"
        />
        <Chests x={head - GAP} f={f} />
        {/* He rides at the head on a white horse, chin raised. */}
        <Horse
          x={head}
          y={ROAD}
          scale={0.95}
          phase={phase}
          coat="#e9e3d4"
          cloth="#5a1f3a"
        />
        <Rider
          x={head}
          y={ROAD}
          scale={0.95}
          phase={phase}
          look={RICH}
          chin={8}
        />
        {/* The near crowd, nearest of all. */}
        {Array.from({ length: 6 }, (_, i) => {
          const x = 60 + i * 200 + 40 * rand(i + 50);
          return (
            <Shadow
              key={`front-${x}`}
              x={x}
              y={2000}
              scale={1.3}
              lean={(lean * 9 + Math.sin(f / 22 + i) * 2) * (x < 540 ? 1 : -1)}
            />
          );
        })}
      </svg>
    </div>
  );
}
