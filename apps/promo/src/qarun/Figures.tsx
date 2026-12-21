// The small figures of "The man who said, I earned it", drawn as SVG in a
// set's world: the heavy keys, a horse and its rider seen from the side,
// and the crowd as shadows. Everyone is faceless: the rider's head is a
// plain shape under his cap, and the crowd are silhouettes.
import type { Look } from "../sitwith/Character";
import { GOLD, GOLD_LIGHT } from "./world";

/** One heavy key hanging from a peg at (x, y), `len` long, turned `swing`
 *  degrees from hanging straight down. */
export function Key({
  x,
  y,
  len,
  swing,
}: {
  x: number;
  y: number;
  len: number;
  swing: number;
}) {
  const ring = len * 0.17;
  const bit = len * 0.2;
  const w = Math.max(3, len * 0.07);
  return (
    <g transform={`rotate(${swing} ${x} ${y})`}>
      <circle cx={x} cy={y + 4} r={w * 0.7} fill="#2b2233" />
      <circle
        cx={x}
        cy={y + ring + 4}
        r={ring}
        fill="none"
        stroke={GOLD}
        strokeWidth={w}
      />
      <line
        x1={x}
        y1={y + ring * 2 + 4}
        x2={x}
        y2={y + len}
        stroke={GOLD}
        strokeLinecap="round"
        strokeWidth={w}
      />
      <path
        d={`M${x} ${y + len - bit} h${bit * 0.7} v${bit * 0.35} h${-bit * 0.3} v${bit * 0.3} h${bit * 0.3} v${bit * 0.35} h${-bit * 0.7}Z`}
        fill={GOLD}
      />
      {/* A glint along the shaft. */}
      <line
        x1={x - w * 0.25}
        y1={y + ring * 2 + 10}
        x2={x - w * 0.25}
        y2={y + len - bit - 6}
        stroke={GOLD_LIGHT}
        strokeLinecap="round"
        strokeWidth={w * 0.3}
        opacity={0.6}
      />
    </g>
  );
}

/** A horse walking to the right, its hooves on y, `scale` big; `phase`
 *  moves the legs (one stride per 2 pi). `cloth` is the silk over its
 *  back. */
export function Horse({
  x,
  y,
  scale = 1,
  phase,
  coat,
  cloth,
}: {
  x: number;
  y: number;
  scale?: number;
  phase: number;
  coat: string;
  cloth: string;
}) {
  const legs: [number, number][] = [
    [-78, 0],
    [-52, Math.PI],
    [62, Math.PI * 0.5],
    [86, Math.PI * 1.5],
  ];
  const lift = Math.abs(Math.sin(phase)) * 4;
  return (
    <g transform={`translate(${x} ${y - lift * scale}) scale(${scale})`}>
      <ellipse
        cx="0"
        cy={lift + 4}
        rx="130"
        ry="12"
        fill="#000"
        opacity="0.18"
      />
      {legs.map(([lx, off]) => {
        const a = Math.sin(phase + off) * 16;
        return (
          <g key={lx} transform={`rotate(${a} ${lx} -120)`}>
            <path
              d={`M${lx - 9} -122 L${lx - 7} -8 L${lx + 9} -8 L${lx + 10} -122Z`}
              fill={coat}
            />
            <rect
              x={lx - 9}
              y={-10}
              width={20}
              height={12}
              rx={3}
              fill="#1e1a22"
            />
          </g>
        );
      })}
      {/* Body, neck and head. */}
      <ellipse cx="0" cy="-160" rx="118" ry="52" fill={coat} />
      <path
        d="M70 -190 C100 -230 120 -280 140 -300 C160 -310 175 -300 172 -288 L196 -250 C202 -238 192 -228 180 -232 L150 -246 C132 -220 120 -180 100 -140Z"
        fill={coat}
      />
      <path
        d="M80 -200 C96 -240 116 -286 138 -304"
        fill="none"
        stroke="#1e1a22"
        strokeLinecap="round"
        strokeWidth="12"
        opacity="0.75"
      />
      <path
        d="M-112 -180 C-150 -170 -160 -120 -150 -84 C-140 -120 -130 -150 -108 -160Z"
        fill="#1e1a22"
        opacity="0.85"
      />
      {/* Silk over its back, with a gold fringe. */}
      <path
        d="M-70 -206 C-30 -214 40 -214 70 -204 L78 -138 C30 -128 -40 -128 -84 -140Z"
        fill={cloth}
      />
      <path
        d="M78 -138 C30 -128 -40 -128 -84 -140"
        fill="none"
        stroke={GOLD_LIGHT}
        strokeDasharray="3 7"
        strokeWidth="8"
      />
    </g>
  );
}

/** A rider sitting a horse drawn by Horse at the same x, y and scale; seen
 *  from the side, faceless. `chin` raises his head, in degrees. */
export function Rider({
  x,
  y,
  scale = 1,
  phase,
  look,
  chin = 0,
}: {
  x: number;
  y: number;
  scale?: number;
  phase: number;
  look: Look;
  chin?: number;
}) {
  const lift = Math.abs(Math.sin(phase)) * 4 + Math.sin(phase * 2) * 2;
  return (
    <g transform={`translate(${x} ${y - lift * scale}) scale(${scale})`}>
      {/* The leg down the horse's side, under the robe. */}
      <path
        d="M-30 -216 C-20 -170 -10 -140 -16 -104 L8 -104 C12 -140 14 -180 18 -214Z"
        fill={look.robeShade}
      />
      {/* The robe's body, upright. */}
      <path
        d="M-44 -208 C-50 -260 -40 -320 -20 -340 C0 -350 24 -344 32 -330 C42 -300 44 -250 36 -206Z"
        fill={look.robe}
      />
      <path
        d="M14 -340 L20 -290"
        stroke={look.trim}
        strokeLinecap="round"
        strokeWidth="7"
      />
      {/* An arm forward to the reins. */}
      <path
        d="M10 -320 C40 -300 60 -270 72 -250"
        fill="none"
        stroke={look.robeShade}
        strokeLinecap="round"
        strokeWidth="20"
      />
      <circle cx="74" cy="-248" r="10" fill={look.skin} />
      {/* Head and cap; no face. */}
      <g transform={`rotate(${-chin} 4 -350)`}>
        <rect x="-8" y="-362" width="22" height="20" rx="8" fill={look.skin} />
        <ellipse cx="4" cy="-384" rx="26" ry="30" fill={look.skin} />
        <path
          d="M-24 -392 C-24 -428 32 -428 32 -392 C14 -398 -6 -398 -24 -392Z"
          fill={look.cap}
        />
      </g>
    </g>
  );
}

/** One of the crowd: a shadow of head and shoulders, its base at (x, y),
 *  leaning `lean` degrees (positive leans right). `away` turns it from the
 *  viewer's side to its back, narrowing it a little. */
export function Shadow({
  x,
  y,
  scale = 1,
  lean = 0,
  away = 0,
  opacity = 0.9,
}: {
  x: number;
  y: number;
  scale?: number;
  lean?: number;
  away?: number;
  opacity?: number;
}) {
  const w = 1 - 0.18 * away;
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${lean} 0 0) scale(${scale * w} ${scale})`}
      opacity={opacity}
    >
      <path
        d="M-110 0 C-112 -90 -96 -150 -46 -168 C-20 -176 20 -176 46 -168 C96 -150 112 -90 110 0Z"
        fill="#0a0c18"
      />
      <ellipse cx="0" cy="-214" rx="46" ry="54" fill="#0a0c18" />
      <path
        d="M-48 -232 C-46 -282 46 -282 48 -232 C20 -238 -20 -238 -48 -232Z"
        fill="#10132a"
      />
    </g>
  );
}
