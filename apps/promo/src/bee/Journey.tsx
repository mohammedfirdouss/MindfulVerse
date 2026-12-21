// Scenes 1 and 2: dawn over mountains, one bee in the first light; then she
// flies on past three homes for honey: combs under a ledge in a rock face,
// a comb under the branch of a tree, and one under the eaves of a house.
// The world is a long strip the camera pans along, with the mountains
// moving slower behind. No one is anywhere.
import { interpolate } from "remotion";

import { ease, prog } from "../kit";
import { Bee, Comb, flight } from "./parts";
import type { FlightKey } from "./parts";
import { AT, GOLD_LIGHT, rand } from "./world";

const GROUND = 1700;
/** Where each home's comb hangs, in the strip's own x. */
const ROCK = { x: 1270, y: 1215 };
const TREE = { x: 2260, y: 1250 };
const HOUSE = { x: 3270, y: 1292 };

/** Where the verse scene starts. */
const A1 = AT[1];

const PAN = {
  easing: ease.inOut,
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/** The camera's left edge in the strip: still for the title, then on to
 *  each home in turn, holding while she passes it. */
function camAt(f: number) {
  return interpolate(
    f,
    [0, A1 + 10, A1 + 115, A1 + 165, A1 + 255, A1 + 300, A1 + 395, AT[2] + 20],
    [
      0,
      0,
      ROCK.x - 540,
      ROCK.x - 540,
      TREE.x - 540,
      TREE.x - 540,
      HOUSE.x - 540,
      HOUSE.x - 500,
    ],
    PAN
  );
}

/** Her path through the strip. */
const PATH: FlightKey[] = [
  [0, 700, 1300, -1],
  [A1 - 10, 660, 1270, -1],
  [A1 + 25, 780, 1230, 1],
  [A1 + 110, ROCK.x - 140, ROCK.y + 170, 1],
  [A1 + 150, ROCK.x - 20, ROCK.y + 230, 1],
  [A1 + 180, ROCK.x + 120, ROCK.y + 150, 1],
  [A1 + 250, TREE.x - 150, TREE.y + 150, 1],
  [A1 + 290, TREE.x + 60, TREE.y + 220, 1],
  [A1 + 315, TREE.x + 140, TREE.y + 140, 1],
  [A1 + 390, HOUSE.x - 140, HOUSE.y + 150, 1],
  [A1 + 430, HOUSE.x + 20, HOUSE.y + 200, 1],
  [AT[2] + 20, HOUSE.x + 180, HOUSE.y + 120, 1],
];

/** A ridge line across the strip, `amp` high over `base`, for a layer of
 *  mountains (sharp) or hills (soft). */
function ridge(
  base: number,
  amp: number,
  step: number,
  seed: number,
  soft = false
) {
  const pts = Array.from({ length: Math.ceil(5200 / step) + 1 }, (_, i) => [
    -200 + i * step,
    base - amp * (0.3 + 0.7 * rand(seed + i)),
  ]);
  const line = soft
    ? pts
        .map(([x, y], i) =>
          i === 0
            ? `M${x} ${y}`
            : `Q${x - step / 2} ${pts[i - 1][1] - amp * 0.2} ${x} ${y}`
        )
        .join(" ")
    : `M${pts.map(([x, y]) => `${x} ${y}`).join("L")}`;
  return `${line} V2200 H-200Z`;
}

const FAR = ridge(1190, 300, 170, 10);
const MID = ridge(1320, 170, 130, 60);
const NEAR = ridge(1520, 90, 240, 120, true);

/** A few bees at home around a comb. */
function Busy({
  x,
  y,
  f,
  seed,
}: {
  x: number;
  y: number;
  f: number;
  seed: number;
}) {
  return (
    <>
      {[0, 1, 2].map((i) => {
        const p = f / (14 + 4 * i) + seed + i * 2.1;
        return (
          <Bee
            key={i}
            x={x + (70 + 20 * i) * Math.cos(p)}
            y={y + 90 + 40 * Math.sin(p * 1.3)}
            size={24}
            f={f + i * 7}
            facing={Math.max(-1, Math.min(1, -Math.sin(p) * 3))}
          />
        );
      })}
    </>
  );
}

function Rock() {
  const { x, y } = ROCK;
  return (
    <g>
      <path
        d={`M${x - 330} ${GROUND + 20} L${x - 270} ${y + 260} L${x - 200} ${y + 200} L${x - 190} ${y + 20} L${x - 120} ${y - 30} L${x - 60} ${y - 210} L${x + 60} ${y - 420} L${x + 230} ${y - 500} L${x + 400} ${y - 330} L${x + 470} ${GROUND + 20}Z`}
        fill="#5a4846"
      />
      <path
        d={`M${x - 120} ${y - 30} L${x - 60} ${y - 210} L${x + 60} ${y - 420} L${x + 230} ${y - 500}`}
        fill="none"
        stroke="#c79a7c"
        strokeWidth={6}
        opacity={0.5}
      />
      {/* The hollow under the ledge. */}
      <path
        d={`M${x - 190} ${y + 10} C${x - 200} ${y + 260} ${x + 180} ${y + 300} ${x + 200} ${y + 10}Z`}
        fill="#271d22"
      />
      <path
        d={`M${x - 200} ${y} H${x + 220}`}
        stroke="#7a625a"
        strokeWidth={20}
        strokeLinecap="round"
      />
      <Comb x={x - 85} y={y + 8} w={70} h={150} />
      <Comb x={x} y={y + 8} w={90} h={200} />
      <Comb x={x + 90} y={y + 8} w={66} h={130} />
    </g>
  );
}

function Tree() {
  const { x, y } = TREE;
  return (
    <g>
      <path
        d={`M${x + 60} ${GROUND + 20} C${x + 80} ${y + 200} ${x + 70} ${y} ${x + 90} ${y - 250} L${x + 150} ${y - 250} C${x + 140} ${y} ${x + 150} ${y + 200} ${x + 170} ${GROUND + 20}Z`}
        fill="#4a3426"
      />
      <path
        d={`M${x + 100} ${y + 30} C${x + 40} ${y - 10} ${x - 60} ${y - 10} ${x - 140} ${y - 30}`}
        stroke="#4a3426"
        strokeWidth={26}
        strokeLinecap="round"
        fill="none"
      />
      {[
        [x - 120, y - 120, 150],
        [x + 40, y - 230, 190],
        [x + 220, y - 140, 170],
        [x + 100, y - 60, 140],
      ].map(([cx, cy, r]) => (
        <g key={cx}>
          <circle cx={cx} cy={cy} r={r} fill="#2f5a3e" />
          <circle
            cx={cx - r * 0.25}
            cy={cy - r * 0.3}
            r={r * 0.6}
            fill="#4c7a4c"
            opacity={0.6}
          />
        </g>
      ))}
      <Comb x={x} y={y + 2} w={84} h={180} />
    </g>
  );
}

function House() {
  const { x, y } = HOUSE;
  return (
    <g>
      <rect
        x={x - 110}
        y={y}
        width={560}
        height={GROUND - y + 20}
        fill="#b98a5e"
      />
      <rect
        x={x + 250}
        y={y}
        width={200}
        height={GROUND - y + 20}
        fill="#9c7048"
      />
      <path
        d={`M${x + 70} ${GROUND + 20} V${GROUND - 160} C${x + 70} ${GROUND - 240} ${x + 170} ${GROUND - 240} ${x + 170} ${GROUND - 160} V${GROUND + 20}Z`}
        fill="#4a3022"
      />
      <rect
        x={x + 290}
        y={y + 110}
        width={90}
        height={110}
        rx={10}
        fill={GOLD_LIGHT}
        opacity={0.75}
      />
      {/* The roof and its beams, out over the wall: the eaves. */}
      <rect x={x - 170} y={y - 34} width={660} height={34} fill="#6e4a30" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect
          key={i}
          x={x - 160 + i * 74}
          y={y - 6}
          width={22}
          height={26}
          rx={4}
          fill="#5a3a24"
        />
      ))}
      <Comb x={x} y={y + 18} w={80} h={160} />
    </g>
  );
}

export function Journey({ f }: { f: number }) {
  const cam = camAt(f);
  const dawn = prog(f, 0, 90, ease.inOut);
  const sunY = 1010 - 110 * prog(f, 0, 360, ease.out);
  const bee = flight(PATH, f);
  const light = 1 - prog(f, AT[1], AT[1] + 60);
  const layer = (p: number) => `translate(${-cam * p} 0)`;
  return (
    <svg
      width={1080}
      height={1920}
      viewBox="0 0 1080 1920"
      style={{ left: 0, position: "absolute", top: 0 }}
    >
      <defs>
        <linearGradient id="j-night" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#12141d" />
          <stop offset="0.6" stopColor="#24306f" />
        </linearGradient>
        <linearGradient id="j-dawn" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#12141d" />
          <stop offset="0.35" stopColor="#2c3a78" />
          <stop offset="0.55" stopColor="#a1809a" />
          <stop offset="0.66" stopColor="#f0bb84" />
        </linearGradient>
        <radialGradient id="j-sun">
          <stop offset="0" stopColor="#ffe8b0" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffe8b0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#j-night)" />
      <rect width={1080} height={1920} fill="url(#j-dawn)" opacity={dawn} />
      <g transform={layer(0.06)}>
        <circle
          cx={560}
          cy={sunY}
          r={520}
          fill="url(#j-sun)"
          opacity={0.7 * dawn}
        />
        <circle cx={560} cy={sunY} r={64} fill="#ffe3a6" opacity={dawn} />
      </g>
      <g transform={layer(0.12)}>
        <path d={FAR} fill="#57497a" />
        <path
          d={FAR}
          fill="none"
          stroke="#f3c98f"
          strokeWidth={4}
          opacity={0.4 * dawn}
        />
      </g>
      <path d={MID} fill="#3a3460" transform={layer(0.3)} />
      <path d={NEAR} fill="#2b3a3a" transform={layer(0.6)} />
      <g transform={layer(1)}>
        <path
          d={`M-200 ${GROUND} C800 ${GROUND - 30} 2000 ${GROUND + 30} 4400 ${GROUND - 20} V2200 H-200Z`}
          fill="#23301f"
        />
        <Rock />
        <Busy x={ROCK.x} y={ROCK.y + 60} f={f} seed={0} />
        <Tree />
        <Busy x={TREE.x} y={TREE.y + 70} f={f} seed={3} />
        <House />
        <Busy x={HOUSE.x} y={HOUSE.y + 60} f={f} seed={6} />
        <Bee
          x={bee.x}
          y={bee.y}
          size={130 - 34 * prog(f, AT[1] - 10, AT[1] + 50, ease.inOut)}
          f={f}
          facing={bee.facing}
          tilt={bee.tilt}
          light={light * dawn}
        />
      </g>
    </svg>
  );
}
