// The MindfulVerse character: an original, faceless man in a kaftan and kufi,
// drawn as soft-shaded SVG so he sits in the same world as the app's indigo
// and adire. Faceless on purpose. Three poses: sitting cross-legged with a
// phone (alone, or in a circle), standing (the two friends after salah), and
// standing in prayer seen from behind (the imam and the row behind him).
import { useId } from "react";

export interface Look {
  /** Kaftan colour. */
  robe: string;
  /** A darker shade of the robe, for folds and the shadow side. */
  robeShade: string;
  /** Kufi colour. */
  cap: string;
  /** Skin tone. */
  skin: string;
  /** Embroidery along the neckline, cuffs and cap. */
  trim: string;
  /** A shawl over the shoulders, seen from behind (the imam). */
  shawl?: string;
}

export const LOOKS: Record<string, Look> = {
  cotton: {
    cap: "#f4f1ea",
    robe: "#eef0f5",
    robeShade: "#c9cedc",
    skin: "#7a4b2e",
    trim: "#2a3a8c",
  },
  earth: {
    cap: "#f4f1ea",
    robe: "#a8774f",
    robeShade: "#7c5537",
    skin: "#6b4026",
    trim: "#f4f1ea",
  },
  indigo: {
    cap: "#f4f1ea",
    robe: "#2a3a8c",
    robeShade: "#1b2559",
    skin: "#8a5a3c",
    trim: "#e3c98f",
  },
  /** The imam: white kaftan and cap, a cream shawl. Original, faceless. */
  imam: {
    cap: "#fbfaf6",
    robe: "#eceae4",
    robeShade: "#bdb8ab",
    shawl: "#d9cfb6",
    skin: "#6e4429",
    trim: "#b59a62",
  },
  sage: {
    cap: "#1b2559",
    robe: "#7d8f7a",
    robeShade: "#5a6b58",
    skin: "#5c3820",
    trim: "#f4f1ea",
  },
};

interface Props {
  look: Look;
  pose?: "sit" | "stand" | "back";
  /** Where the base of the figure sits on the canvas, and its size. */
  x: number;
  y: number;
  scale?: number;
  /** 0 to 1: how brightly the phone lights him. 0 hides the phone. */
  glow?: number;
  /** Head tilt in degrees; positive looks down at the phone. */
  tilt?: number;
  /** Frame, for a slow breath. */
  t?: number;
  /** Mirror him, to face the other way. */
  flip?: boolean;
  /** 0 to 1: how far his right arm swings out and up, as in a proud
   *  sweep over all he owns. */
  reach?: number;
  /** Degrees each arm turns in or out at the shoulder: swung back and
   *  forth, his hands wring at his chest. */
  wring?: number;
}

export function Character({
  look,
  pose = "sit",
  x,
  y,
  scale = 1,
  glow = 1,
  tilt = 8,
  t = 0,
  flip = false,
  reach = 0,
  wring = 0,
}: Props) {
  const id = useId().replaceAll(":", "");
  const breath = Math.sin(t / 28) * 3;
  if (pose === "back") {
    return <Back look={look} x={x} y={y} scale={scale} breath={breath} />;
  }
  const sit = pose === "sit";
  // Shoulders and head ride the breath; the base stays put.
  const top = sit ? -430 : -720;
  const headY = top - 92 + breath;
  return (
    <svg
      style={{
        left: x - 300 * scale,
        overflow: "visible",
        position: "absolute",
        top: y - 760 * scale,
      }}
      width={600 * scale}
      height={800 * scale}
      viewBox="-300 -760 600 800"
    >
      <defs>
        <linearGradient id={`robe-${id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={look.robeShade} />
          <stop offset="0.45" stopColor={look.robe} />
          <stop offset="1" stopColor={look.robeShade} />
        </linearGradient>
        <radialGradient id={`head-${id}`} cx="0.42" cy="0.6" r="0.8">
          <stop offset="0" stopColor={look.skin} />
          <stop offset="0.7" stopColor={look.skin} />
          <stop offset="1" stopColor="#0b0e26" stopOpacity="0.55" />
        </radialGradient>
        <radialGradient id={`glow-${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#dfe6ff" stopOpacity={0.42 * glow} />
          <stop offset="1" stopColor="#dfe6ff" stopOpacity="0" />
        </radialGradient>
        <filter id={`soft-${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <g transform={flip ? "scale(-1,1)" : undefined}>
        {/* Contact shadow on the floor. */}
        <ellipse
          cx="0"
          cy="6"
          rx={sit ? 250 : 120}
          ry={sit ? 34 : 18}
          fill="#000"
          opacity="0.28"
          filter={`url(#soft-${id})`}
        />

        {sit ? (
          <>
            {/* Crossed legs under the kaftan. */}
            <path
              d="M-240 -10 C-250 -80 -150 -120 0 -118 C150 -120 250 -80 240 -10 C200 18 -200 18 -240 -10Z"
              fill={look.robeShade}
            />
            {/* The kaftan's body. */}
            <path
              d={`M-118 ${top + breath} C-160 ${top + 40} -205 -200 -205 -90 C-205 -70 205 -70 205 -90 C205 -200 160 ${top + 40} 118 ${top + breath} C80 ${top - 30 + breath} -80 ${top - 30 + breath} -118 ${top + breath}Z`}
              fill={`url(#robe-${id})`}
            />
          </>
        ) : (
          <path
            d={`M-112 ${top + breath} C-150 ${top + 60} -165 -200 -150 -8 C-90 4 90 4 150 -8 C165 -200 150 ${top + 60} 112 ${top + breath} C76 ${top - 28 + breath} -76 ${top - 28 + breath} -112 ${top + breath}Z`}
            fill={`url(#robe-${id})`}
          />
        )}

        {/* Folds in the kaftan: soft creases that catch the light. */}
        <g
          fill="none"
          stroke={look.robeShade}
          strokeLinecap="round"
          strokeWidth="5"
          opacity="0.55"
        >
          {sit ? (
            <>
              <path d={`M-150 ${top + 170} C-170 -250 -175 -170 -160 -96`} />
              <path d={`M150 ${top + 170} C170 -250 175 -170 160 -96`} />
              <path d="M-40 -112 C-60 -80 -95 -50 -150 -34" />
              <path d="M40 -112 C60 -80 95 -50 150 -34" />
              <path d="M0 -108 C-4 -80 -2 -50 6 -22" />
            </>
          ) : (
            <>
              <path d={`M-70 ${top + 210} C-82 -400 -96 -200 -104 -16`} />
              <path d={`M70 ${top + 210} C82 -400 96 -200 104 -16`} />
              <path d={`M0 ${top + 300} C-6 -300 6 -150 0 -12`} />
            </>
          )}
        </g>
        <g
          fill="none"
          stroke="#ffffff"
          strokeLinecap="round"
          strokeWidth="3"
          opacity="0.12"
        >
          {sit ? (
            <path d={`M-130 ${top + 160} C-148 -260 -150 -180 -138 -100`} />
          ) : (
            <path d={`M-52 ${top + 220} C-62 -400 -74 -200 -82 -20`} />
          )}
        </g>

        {/* Embroidered neckline. */}
        <path
          d={`M-46 ${top - 4 + breath} L0 ${top + 70 + breath} L46 ${top - 4 + breath}`}
          fill="none"
          stroke={look.trim}
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={`M0 ${top + 70 + breath} V${top + 150 + breath}`}
          stroke={look.trim}
          strokeWidth="6"
          strokeDasharray="2 12"
          strokeLinecap="round"
        />

        {/* Arms: full sleeves bending in to hold the phone at the chest. */}
        {[-1, 1].map((side) => {
          const handY = sit ? -244 : top + 288;
          const sx = side * 118;
          const sy = top + 30 + breath;
          const turn = side * wring - (side === 1 ? reach * 115 : 0);
          return (
            <g
              key={side}
              transform={turn === 0 ? undefined : `rotate(${turn} ${sx} ${sy})`}
            >
              <path
                d={`M${sx} ${sy} C${side * 196} ${sy + 80} ${side * 200} ${handY - 40} ${side * 120} ${handY + 6} L${side * 52} ${handY + 22} C${side * 40} ${handY - 4} ${side * 70} ${handY - 26} ${side * 104} ${handY - 34} C${side * 138} ${handY - 70} ${side * 130} ${sy + 110} ${side * 70} ${sy + 40}Z`}
                fill={look.robe}
                stroke={look.robeShade}
                strokeWidth="6"
                strokeLinejoin="round"
              />
              <ellipse
                cx={side * 40}
                cy={handY + 10}
                rx="22"
                ry="19"
                fill={look.skin}
              />
            </g>
          );
        })}

        {glow > 0 ? (
          <>
            {/* The phone, its screen lighting the hands and chest. */}
            <ellipse
              cx="0"
              cy={sit ? -300 : top + 230}
              rx="105"
              ry="130"
              fill={`url(#glow-${id})`}
            />
            <rect
              x="-30"
              y={sit ? -296 : top + 236}
              width="60"
              height="104"
              rx="10"
              fill="#12141d"
              transform={`rotate(-14 0 ${sit ? -244 : top + 288})`}
            />
            <rect
              x="-25"
              y={sit ? -291 : top + 241}
              width="50"
              height="94"
              rx="7"
              fill="#dfe6ff"
              opacity={0.35 + 0.65 * glow}
              transform={`rotate(-14 0 ${sit ? -244 : top + 288})`}
            />
          </>
        ) : null}

        {/* Neck, head and kufi; no face, on purpose. */}
        <g transform={`rotate(${tilt} 0 ${headY + 60})`}>
          <rect
            x="-26"
            y={headY + 40}
            width="52"
            height="48"
            rx="18"
            fill={look.skin}
          />
          <ellipse
            cx="0"
            cy={headY}
            rx="64"
            ry="76"
            fill={`url(#head-${id})`}
          />
          <path
            d={`M-66 ${headY - 26} C-64 ${headY - 92} 64 ${headY - 92} 66 ${headY - 26} C30 ${headY - 34} -30 ${headY - 34} -66 ${headY - 26}Z`}
            fill={look.cap}
          />
          <path
            d={`M-62 ${headY - 34} C-28 ${headY - 42} 28 ${headY - 42} 62 ${headY - 34}`}
            fill="none"
            stroke={look.trim}
            strokeWidth="7"
            strokeDasharray="10 8"
            opacity="0.85"
          />
        </g>
      </g>
    </svg>
  );
}

/** Standing in prayer, seen from behind: the hands are folded in front, so
 *  only the sleeves show at his sides; the back of the head under the kufi. */
function Back({
  look,
  x,
  y,
  scale,
  breath,
}: {
  look: Look;
  x: number;
  y: number;
  scale: number;
  breath: number;
}) {
  const id = useId().replaceAll(":", "");
  const top = -720 + breath * 0.5;
  const headY = top - 88;
  return (
    <svg
      style={{
        left: x - 300 * scale,
        overflow: "visible",
        position: "absolute",
        top: y - 960 * scale,
      }}
      width={600 * scale}
      height={1000 * scale}
      viewBox="-300 -960 600 1000"
    >
      <defs>
        <linearGradient id={`back-robe-${id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={look.robeShade} />
          <stop offset="0.5" stopColor={look.robe} />
          <stop offset="1" stopColor={look.robeShade} />
        </linearGradient>
        <filter
          id={`back-soft-${id}`}
          x="-50%"
          y="-50%"
          width="200%"
          height="200%"
        >
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <ellipse
        cx="0"
        cy="6"
        rx="130"
        ry="20"
        fill="#000"
        opacity="0.3"
        filter={`url(#back-soft-${id})`}
      />
      {/* The kaftan from behind, wide at the shoulders. */}
      <path
        d={`M-124 ${top} C-168 ${top + 70} -170 -200 -156 -8 C-92 6 92 6 156 -8 C170 -200 168 ${top + 70} 124 ${top} C84 ${top - 26} -84 ${top - 26} -124 ${top}Z`}
        fill={`url(#back-robe-${id})`}
      />
      {/* Sleeves along his sides; the hands are folded out of sight. */}
      {[-1, 1].map((side) => (
        <path
          key={side}
          d={`M${side * 124} ${top + 4} C${side * 176} ${top + 90} ${side * 182} ${top + 260} ${side * 160} ${top + 330} C${side * 140} ${top + 350} ${side * 118} ${top + 320} ${side * 112} ${top + 270} C${side * 108} ${top + 180} ${side * 104} ${top + 80} ${side * 96} ${top + 20}Z`}
          fill={look.robe}
          stroke={look.robeShade}
          strokeWidth="6"
          strokeLinejoin="round"
        />
      ))}
      <g
        fill="none"
        stroke={look.robeShade}
        strokeLinecap="round"
        strokeWidth="5"
        opacity="0.55"
      >
        <path d={`M-60 ${top + 330} C-70 -400 -86 -200 -96 -14`} />
        <path d={`M60 ${top + 330} C70 -400 86 -200 96 -14`} />
        <path d={`M0 ${top + 40} C-4 -300 4 -150 0 -10`} />
      </g>
      {look.shawl ? (
        <path
          d={`M-122 ${top + 2} C-80 ${top - 22} 80 ${top - 22} 122 ${top + 2} C130 ${top + 120} 100 ${top + 260} 0 ${top + 300} C-100 ${top + 260} -130 ${top + 120} -122 ${top + 2}Z`}
          fill={look.shawl}
          stroke={look.trim}
          strokeWidth="5"
          opacity="0.95"
        />
      ) : null}
      {/* Neck, the back of the head and the kufi; no face, on purpose. */}
      <rect
        x="-28"
        y={headY + 34}
        width="56"
        height="62"
        rx="20"
        fill={look.skin}
      />
      <ellipse cx="0" cy={headY} rx="62" ry="74" fill={look.skin} />
      <path
        d={`M-64 ${headY + 6} C-66 ${headY - 96} 66 ${headY - 96} 64 ${headY + 6} C30 ${headY - 4} -30 ${headY - 4} -64 ${headY + 6}Z`}
        fill={look.cap}
      />
      <path
        d={`M-62 ${headY - 2} C-28 ${headY - 12} 28 ${headY - 12} 62 ${headY - 2}`}
        fill="none"
        stroke={look.trim}
        strokeWidth="7"
        strokeDasharray="10 8"
        opacity="0.85"
      />
    </svg>
  );
}
