// The room of "The weakest house": a dark wall with a shelf, and on it the
// things we lean on (a stack of coins, a phone glowing with hearts, a
// trophy), with a window above that lightens to dawn when the camera pulls
// back. World coordinates match the frame (1080 x 1920) at zoom 1; the
// window sits above the frame, at y -1150 to -50.
import type { ReactNode } from "react";
import { useCurrentFrame } from "remotion";

import { C } from "../brand";
import { DropThread, HUB, Spider, Web } from "./Web";
import type { WebState } from "./Web";

export interface Camera {
  /** Zoom. */
  s: number;
  /** The world point held at the frame point (sx, sy). */
  fx: number;
  fy: number;
  sx: number;
  sy: number;
}

/** A camera held on the web's hub, at zoom `s`, with the hub at frame y `sy`. */
export const onHub = (s: number, sy = 1380): Camera => ({
  fx: 540,
  fy: 1380,
  s,
  sx: 540,
  sy,
});

/** The camera part way from a to b. */
export const between = (a: Camera, b: Camera, p: number): Camera => ({
  fx: a.fx + (b.fx - a.fx) * p,
  fy: a.fy + (b.fy - a.fy) * p,
  s: a.s + (b.s - a.s) * p,
  sx: a.sx + (b.sx - a.sx) * p,
  sy: a.sy + (b.sy - a.sy) * p,
});

export interface SpiderState {
  x: number;
  y: number;
  angle: number;
  walk: number;
  opacity: number;
}

export interface Glow {
  coins: number;
  phone: number;
  trophy: number;
}

export interface HouseState {
  cam: Camera;
  /** How lit the room is, 0 (dark) to 1. */
  light: number;
  /** How far the window has come to dawn, 0-1. */
  dawn: number;
  web: Omit<WebState, "f">;
  /** How visible the web is, and how much light runs along it. */
  webOpacity: number;
  glint: number;
  /** The thread the spider first drops on, down to y (or none). */
  drop: { y: number; opacity: number } | null;
  spider: SpiderState | null;
  glow: Glow;
}

const SHELF_Y = 1600;
const GOLD = "#c9a66b";
const GOLD_LIGHT = "#ecd29a";
const GOLD_DARK = "#7d5f35";
const HEART =
  "M0 9C-13 0 -9 -10 -4 -10C-1.5 -10 0 -8 0 -6.5C0 -8 1.5 -10 4 -10C9 -10 13 0 0 9Z";

/** A soft light behind one of the things, when its word is on screen. */
function Halo({
  x,
  y,
  r,
  amount,
}: {
  x: number;
  y: number;
  r: number;
  amount: number;
}) {
  if (amount <= 0) {
    return null;
  }
  return <circle cx={x} cy={y} r={r} fill="url(#halo)" opacity={amount} />;
}

function Wall({ dawn }: { dawn: number }) {
  return (
    <>
      <rect x={-1400} y={-2400} width={3900} height={5600} fill="url(#wall)" />
      {/* Warmth from the window as dawn comes. */}
      <rect
        x={-1400}
        y={-2400}
        width={3900}
        height={5600}
        fill="url(#dawnWash)"
        opacity={dawn}
      />
    </>
  );
}

function DawnWindow({ dawn, f }: { dawn: number; f: number }) {
  const arch =
    "M100 -50V-760C100 -980 300 -1150 540 -1150C780 -1150 980 -980 980 -760V-50Z";
  const pane =
    "M134 -84V-756C134 -958 318 -1116 540 -1116C762 -1116 946 -958 946 -756V-84Z";
  const stars = [
    [300, -900, 4],
    [700, -980, 3],
    [820, -760, 3],
    [400, -680, 2.6],
    [600, -820, 3.4],
  ];
  return (
    <g>
      <path d={arch} fill="#0b0e26" />
      <path d={pane} fill="url(#nightSky)" />
      <path d={pane} fill="url(#dawnSky)" opacity={dawn} />
      <ellipse
        cx={540}
        cy={-84}
        rx={420}
        ry={260}
        fill="url(#sun)"
        opacity={dawn}
      />
      {stars.map(([cx, cy, r], i) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r={r}
          fill={C.nightInk}
          opacity={(1 - dawn) * (0.55 + 0.45 * Math.abs(Math.sin(f / 20 + i)))}
        />
      ))}
      {/* Mullions. */}
      <path d="M540 -1116V-84M134 -560H946" stroke="#0b0e26" strokeWidth={22} />
      {/* The sill. */}
      <rect x={70} y={-60} width={940} height={36} rx={8} fill="#2a2440" />
    </g>
  );
}

/** Dawn light falling from the window onto the shelf. */
function Beam({ dawn, f }: { dawn: number; f: number }) {
  if (dawn <= 0) {
    return null;
  }
  const drift = Math.sin(f / 40) * 10;
  return (
    <g opacity={dawn} style={{ mixBlendMode: "screen" }}>
      <path
        d={`M160 -70L940 -70L${1060 + drift} ${SHELF_Y + 60}L${-60 + drift} ${SHELF_Y + 60}Z`}
        fill="url(#beam)"
      />
      {Array.from({ length: 18 }, (_, i) => {
        const x = 200 + ((i * 137) % 700) + Math.sin(f / 30 + i) * 30;
        const y = ((i * 263 + f * (0.6 + (i % 3) * 0.2)) % 1600) - 40;
        return (
          <circle
            key={`mote-${i * 137}`}
            cx={x}
            cy={y}
            r={2 + (i % 3)}
            fill="#ffe7c2"
            opacity={0.35 + 0.3 * Math.sin(f / 15 + i)}
          />
        );
      })}
    </g>
  );
}

function Shelf() {
  return (
    <g>
      {/* Shadow under the shelf on the wall. */}
      <rect
        x={60}
        y={SHELF_Y + 40}
        width={960}
        height={70}
        fill="url(#shelfShadow)"
      />
      {[200, 880].map((x) => (
        <path
          key={x}
          d={`M${x - 14} ${SHELF_Y + 40}H${x + 14}V${SHELF_Y + 70}L${x - 70} ${SHELF_Y + 170}H${x - 100}Z`}
          fill="#2d2230"
        />
      ))}
      <rect x={60} y={SHELF_Y} width={960} height={44} rx={6} fill="#3b2c2a" />
      <rect x={60} y={SHELF_Y} width={960} height={8} rx={4} fill="#5a4438" />
    </g>
  );
}

function Coins({ glow }: { glow: number }) {
  const n = 13;
  const h = 11;
  return (
    <g>
      <Halo x={231} y={1500} r={230} amount={glow} />
      {Array.from({ length: n }, (_, i) => {
        const y = SHELF_Y - 14 - i * h;
        const dx = Math.sin(i * 2.3) * 4;
        return (
          <g key={`coin-${y}`}>
            <rect x={161 + dx} y={y} width={140} height={14} fill={GOLD_DARK} />
            <ellipse
              cx={231 + dx}
              cy={y + 14}
              rx={70}
              ry={15}
              fill={GOLD_DARK}
            />
            <ellipse
              cx={231 + dx}
              cy={y}
              rx={70}
              ry={15}
              fill={i === n - 1 ? GOLD : "#a8854f"}
            />
          </g>
        );
      })}
      {/* The top coin, with a ring and a glint. */}
      <ellipse
        cx={231}
        cy={1452 + 0}
        rx={50}
        ry={10}
        fill="none"
        stroke={GOLD_LIGHT}
        strokeWidth={3}
        opacity={0.7}
      />
      <path
        d="M190 1446Q215 1440 240 1443"
        stroke="#fff3d2"
        strokeWidth={3}
        fill="none"
        opacity={0.6}
      />
    </g>
  );
}

/** A phone propped on the shelf, lit, with hearts (no app of any kind). */
function Phone({ glow, f }: { glow: number; f: number }) {
  const x = 425;
  const y = 1160;
  const w = 230;
  const h = SHELF_Y - y;
  const floating = Array.from({ length: 6 }, (_, i) => {
    const cycle = 90;
    const p = ((f + i * 15) % cycle) / cycle;
    return {
      key: `float-${i}`,
      o: Math.sin(p * Math.PI),
      s: 0.9 + (i % 3) * 0.25,
      x: x + w - 50 + Math.sin(p * 6 + i) * 14 - (i % 2) * 26,
      y: y + h - 70 - p * 220,
    };
  });
  return (
    <g>
      <circle
        cx={x + w / 2}
        cy={y + h / 2}
        r={360}
        fill="url(#phoneLight)"
        opacity={0.75 + glow * 0.25}
      />
      <Halo x={x + w / 2} y={y + h / 2} r={300} amount={glow} />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={34}
        fill="#0d0f1a"
        stroke="#3a3f58"
        strokeWidth={3}
      />
      <rect
        x={x + 12}
        y={y + 14}
        width={w - 24}
        height={h - 28}
        rx={24}
        fill="url(#screen)"
      />
      {/* A big heart and three rows, each with its own small heart. */}
      <g
        transform={`translate(${x + w / 2} ${y + 120}) scale(${3.6 + glow * 0.4})`}
      >
        <path d={HEART} fill={GOLD_LIGHT} />
      </g>
      {[0, 1, 2].map((row) => (
        <g key={`row-${row}`}>
          <rect
            x={x + 32}
            y={y + 210 + row * 54}
            width={120}
            height={14}
            rx={7}
            fill="rgba(232,234,242,0.35)"
          />
          <rect
            x={x + 32}
            y={y + 232 + row * 54}
            width={80}
            height={10}
            rx={5}
            fill="rgba(232,234,242,0.2)"
          />
          <g
            transform={`translate(${x + w - 46} ${y + 226 + row * 54}) scale(1.3)`}
          >
            <path d={HEART} fill={GOLD} />
          </g>
        </g>
      ))}
      {floating.map((p) => (
        <g
          key={p.key}
          opacity={p.o * 0.9}
          transform={`translate(${p.x} ${p.y}) scale(${p.s})`}
        >
          <path d={HEART} fill={GOLD_LIGHT} />
        </g>
      ))}
    </g>
  );
}

function Trophy({ glow }: { glow: number }) {
  return (
    <g>
      <Halo x={850} y={1420} r={250} amount={glow} />
      {/* Handles. */}
      <path
        d="M780 1310C720 1310 712 1400 790 1420M920 1310C980 1310 988 1400 910 1420"
        fill="none"
        stroke={GOLD}
        strokeWidth={12}
        strokeLinecap="round"
      />
      {/* The cup. */}
      <path
        d="M770 1290H930C930 1400 900 1460 850 1470C800 1460 770 1400 770 1290Z"
        fill="url(#gold)"
      />
      <ellipse cx={850} cy={1290} rx={80} ry={14} fill={GOLD_DARK} />
      <path
        d="M792 1310C792 1380 808 1430 830 1448"
        stroke="#fff3d2"
        strokeWidth={5}
        fill="none"
        opacity={0.45}
      />
      {/* Stem and base. */}
      <rect x={836} y={1468} width={28} height={64} fill={GOLD_DARK} />
      <ellipse cx={850} cy={1532} rx={46} ry={10} fill={GOLD} />
      <rect x={764} y={1546} width={172} height={54} rx={6} fill="#2d2230" />
      <rect
        x={808}
        y={1560}
        width={84}
        height={24}
        rx={3}
        fill={GOLD}
        opacity={0.85}
      />
    </g>
  );
}

/** Dust carried on the breeze, left to right across the web. */
function Breeze({ wind, f }: { wind: number; f: number }) {
  if (wind <= 0) {
    return null;
  }
  return (
    <g opacity={Math.min(1, wind / 12)}>
      {Array.from({ length: 34 }, (_, i) => {
        const speed = 5 + (i % 4) * 2;
        const x = ((i * 211 + f * speed) % 1500) - 200;
        const y = 420 + ((i * 397) % 1400) + Math.sin(f / 10 + i) * 24;
        const r = 2 + (i % 3);
        return (
          <g key={`dust-${i * 211}`}>
            <path
              d={`M${x - 26 - r * 6} ${y}H${x}`}
              stroke="url(#dustTail)"
              strokeWidth={r * 1.4}
              strokeLinecap="round"
            />
            <circle cx={x} cy={y} r={r} fill="rgba(240,232,214,0.6)" />
          </g>
        );
      })}
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <linearGradient id="wall" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#0c0f26" />
        <stop offset="0.55" stopColor="#151937" />
        <stop offset="0.8" stopColor="#1a1830" />
        <stop offset="1" stopColor="#0e0d18" />
      </linearGradient>
      <radialGradient id="dawnWash" cx="0.5" cy="0.32" r="0.35">
        <stop offset="0" stopColor="#f2b98a" stopOpacity="0.32" />
        <stop offset="1" stopColor="#f2b98a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="nightSky" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#111842" />
        <stop offset="1" stopColor="#24306f" />
      </linearGradient>
      <linearGradient id="dawnSky" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#2a3a8c" />
        <stop offset="0.55" stopColor="#8a7fb0" />
        <stop offset="0.85" stopColor="#efb58c" />
        <stop offset="1" stopColor="#f7d6a6" />
      </linearGradient>
      <radialGradient id="sun">
        <stop offset="0" stopColor="#fff1d2" stopOpacity="0.95" />
        <stop offset="0.4" stopColor="#f7c98f" stopOpacity="0.55" />
        <stop offset="1" stopColor="#f7c98f" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="beam" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#ffd9a8" stopOpacity="0.34" />
        <stop offset="1" stopColor="#ffd9a8" stopOpacity="0.04" />
      </linearGradient>
      <linearGradient id="shelfShadow" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#05060b" stopOpacity="0.6" />
        <stop offset="1" stopColor="#05060b" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="dustTail" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#f0e8d6" stopOpacity="0" />
        <stop offset="1" stopColor="#f0e8d6" stopOpacity="0.35" />
      </linearGradient>
      <radialGradient id="halo">
        <stop offset="0" stopColor="#f3d696" stopOpacity="0.42" />
        <stop offset="1" stopColor="#f3d696" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="phoneLight">
        <stop offset="0" stopColor="#5a6cd0" stopOpacity="0.45" />
        <stop offset="1" stopColor="#5a6cd0" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="screen" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#2a3a8c" />
        <stop offset="1" stopColor="#1b2559" />
      </linearGradient>
      <linearGradient id="gold" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor={GOLD_DARK} />
        <stop offset="0.35" stopColor={GOLD_LIGHT} />
        <stop offset="1" stopColor={GOLD} />
      </linearGradient>
    </defs>
  );
}

const camTransform = (c: Camera) =>
  `translate(${c.sx} ${c.sy}) scale(${c.s}) translate(${-c.fx} ${-c.fy})`;

/** The whole room, as `state` has it, with anything in `children` drawn on
 *  top in frame coordinates. */
export function House({
  state,
  children,
}: {
  state: HouseState;
  children?: ReactNode;
}) {
  const f = useCurrentFrame();
  const dark = 1 - state.light;
  const web = { ...state.web, f };
  return (
    <>
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{ left: 0, position: "absolute", top: 0 }}
      >
        <Defs />
        <g transform={camTransform(state.cam)}>
          <Wall dawn={state.dawn} />
          <DawnWindow dawn={state.dawn} f={f} />
          <Shelf />
          <Coins glow={state.glow.coins} />
          <Trophy glow={state.glow.trophy} />
          <Phone glow={state.glow.phone} f={f} />
          <Beam dawn={state.dawn} f={f} />
        </g>
        {/* The dark of the room before it is lit (scene 1). */}
        <rect width={1080} height={1920} fill="#05060b" opacity={dark * 0.94} />
        <g transform={camTransform(state.cam)}>
          <Breeze wind={state.web.wind} f={f} />
          <g opacity={state.webOpacity}>
            <Web state={web} glint={state.glint} />
          </g>
          {state.drop ? (
            <g opacity={state.drop.opacity}>
              <DropThread x={HUB.x} y={state.drop.y} shine={f / 60} />
            </g>
          ) : null}
          {state.spider ? <Spider {...state.spider} /> : null}
        </g>
      </svg>
      {children}
    </>
  );
}
