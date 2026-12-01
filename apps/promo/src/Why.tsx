// "Why MindfulVerse exists": a seven-slide carousel (1080x1350) in the same
// quiet system as Slides.tsx: deep indigo, a faint adire ground, a thin
// diamond-cornered frame, the mark at the bottom. Screens are real captures
// of the live app (public/screens/three), never mock-ups.
import type { ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

import { markBounds, markPath } from "../../../packages/core/brand";
import { C, clothTile, F } from "./brand";
import { Fonts } from "./kit";

export const WHY_IDS = [
  "01-cover",
  "02-most-apps",
  "03-slower",
  "04-understand",
  "05-write",
  "06-week-later",
  "07-close",
] as const;
export type WhyId = (typeof WHY_IDS)[number];

export interface WhyProps {
  slide: WhyId;
  [key: string]: unknown;
}

const INSET = 48;
const GLOW = "#2c3a86";
export const SOFT = "rgba(244, 245, 248, 0.8)";
export const FAINT = "rgba(244, 245, 248, 0.56)";
export const GHOST = "rgba(244, 245, 248, 0.38)";
const SHADOW =
  "0 40px 90px rgba(6, 9, 30, 0.55), 0 8px 24px rgba(6, 9, 30, 0.35)";
/** Captures are 390x844 CSS px at 3x (1170x2532). */
const CAP_W = 1170;
const CAP_H = 2532;

export function Ground({ glowAt = "50% 44%" }: { glowAt?: string }) {
  const corner = (x: "left" | "right", y: "top" | "bottom") => (
    <div
      style={{
        [x]: INSET - 7,
        [y]: INSET - 7,
        background: C.indigoDeep,
        border: "1.5px solid rgba(244, 245, 248, 0.38)",
        height: 14,
        position: "absolute",
        transform: "rotate(45deg)",
        width: 14,
      }}
    />
  );
  const mask = `radial-gradient(ellipse 62% 52% at ${glowAt}, transparent 35%, #000 100%)`;
  return (
    <>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 72% 56% at ${glowAt}, ${GLOW} 0%, ${C.indigoDeep} 62%, #141c46 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          WebkitMaskImage: mask,
          backgroundImage: clothTile(C.cotton, 0.035, 120),
          backgroundSize: "120px 120px",
          maskImage: mask,
        }}
      />
      <div
        style={{
          border: "1.5px solid rgba(244, 245, 248, 0.18)",
          inset: INSET,
          position: "absolute",
        }}
      />
      {corner("left", "top")}
      {corner("right", "top")}
      {corner("left", "bottom")}
      {corner("right", "bottom")}
    </>
  );
}

export function MarkSvg({
  width,
  color = C.cotton,
}: {
  width: number;
  color?: string;
}) {
  const b = markBounds();
  return (
    <svg
      width={width}
      height={width * (b.height / b.width)}
      viewBox={`${b.minX} ${b.minY} ${b.width} ${b.height}`}
    >
      <path d={markPath()} fill={color} />
    </svg>
  );
}

export function Signature() {
  return (
    <div
      style={{
        alignItems: "center",
        bottom: INSET + 46,
        display: "flex",
        gap: 14,
        justifyContent: "center",
        left: 0,
        opacity: 0.6,
        position: "absolute",
        right: 0,
      }}
    >
      <MarkSvg width={40} />
      <span
        style={{
          color: C.cotton,
          fontFamily: F.ui,
          fontSize: 27,
          fontWeight: 500,
          letterSpacing: 0.3,
        }}
      >
        MindfulVerse
      </span>
    </div>
  );
}

export function DyeRule({ align = "center" }: { align?: "center" | "start" }) {
  const line = { background: GHOST, height: 1.5, width: 64 };
  return (
    <div
      style={{
        alignItems: "center",
        display: "flex",
        gap: 14,
        justifyContent: align === "center" ? "center" : "flex-start",
      }}
    >
      {align === "center" && <div style={line} />}
      <div
        style={{
          background: "rgba(244, 245, 248, 0.6)",
          height: 9,
          transform: "rotate(45deg)",
          width: 9,
        }}
      />
      <div style={line} />
    </div>
  );
}

export function Headline({
  children,
  size = 76,
  align = "center",
}: {
  children: ReactNode;
  size?: number;
  align?: "center" | "left";
}) {
  return (
    <h1
      style={{
        color: C.cotton,
        fontFamily: F.ui,
        fontSize: size,
        fontWeight: 600,
        letterSpacing: -1,
        lineHeight: 1.12,
        margin: 0,
        textAlign: align,
        textWrap: "balance",
      }}
    >
      {children}
    </h1>
  );
}

export function Sub({
  children,
  size = 34,
  align = "center",
}: {
  children: ReactNode;
  size?: number;
  align?: "center" | "left";
}) {
  return (
    <p
      style={{
        color: SOFT,
        fontFamily: F.text,
        fontSize: size,
        lineHeight: 1.45,
        margin: 0,
        textAlign: align,
        textWrap: "balance",
      }}
    >
      {children}
    </p>
  );
}

/** A real capture in a slim rounded device frame with a soft shadow. */
export function Device({ src, width }: { src: string; width: number }) {
  const bezel = Math.round(width * 0.035);
  const screenW = width - bezel * 2;
  const screenH = Math.round(screenW * (CAP_H / CAP_W));
  return (
    <div
      style={{
        background: "#0d1233",
        borderRadius: width * 0.14,
        boxShadow: SHADOW,
        padding: bezel,
        width,
      }}
    >
      <Img
        src={staticFile(`screens/three/${src}`)}
        style={{
          borderRadius: width * 0.11,
          display: "block",
          height: screenH,
          width: screenW,
        }}
      />
    </div>
  );
}

/** A region of a capture, lifted out as a card: [x, y, w, h] in capture px. */
export function Lifted({
  src,
  region,
  width,
  fade = false,
}: {
  src: string;
  region: [number, number, number, number];
  width: number;
  /** Fade the bottom edge where the screen's content carries on. */
  fade?: boolean;
}) {
  const [x, y, w, h] = region;
  const scale = width / w;
  return (
    <div
      style={{
        background: "#f4f5f8",
        borderRadius: 28,
        boxShadow: SHADOW,
        height: h * scale,
        overflow: "hidden",
        position: "relative",
        width,
      }}
    >
      <div
        style={{
          inset: 0,
          position: "absolute",
          ...(fade
            ? {
                WebkitMaskImage:
                  "linear-gradient(to bottom, #000 78%, transparent 100%)",
                maskImage:
                  "linear-gradient(to bottom, #000 78%, transparent 100%)",
              }
            : {}),
        }}
      >
        <Img
          src={staticFile(`screens/three/${src}`)}
          style={{
            height: CAP_H * scale,
            left: -x * scale,
            position: "absolute",
            top: -y * scale,
            width: CAP_W * scale,
          }}
        />
      </div>
    </div>
  );
}

export const Column = ({
  children,
  justify = "center",
  pad = "150px 140px 230px",
  gap = 0,
}: {
  children: ReactNode;
  justify?: "center" | "flex-start";
  pad?: string;
  gap?: number;
}) => (
  <AbsoluteFill
    style={{
      alignItems: "center",
      display: "flex",
      flexDirection: "column",
      gap,
      justifyContent: justify,
      padding: pad,
    }}
  >
    {children}
  </AbsoluteFill>
);

export function FaintDiamond({
  size,
  top = "45%",
}: {
  size: number;
  top?: string;
}) {
  return (
    <>
      <div
        style={{
          border: "2px solid rgba(244, 245, 248, 0.08)",
          height: size,
          left: "50%",
          position: "absolute",
          top,
          transform: "translate(-50%, -50%) rotate(45deg)",
          width: size,
        }}
      />
      <div
        style={{
          border: "1.5px solid rgba(244, 245, 248, 0.05)",
          height: size * 0.84,
          left: "50%",
          position: "absolute",
          top,
          transform: "translate(-50%, -50%) rotate(45deg)",
          width: size * 0.84,
        }}
      />
    </>
  );
}

function Cover() {
  return (
    <>
      <Ground />
      <FaintDiamond size={600} />
      <Column>
        <Headline size={86}>We read the Qur’an.</Headline>
        <div style={{ height: 22 }} />
        <p
          style={{
            color: SOFT,
            fontFamily: F.text,
            fontSize: 60,
            fontStyle: "italic",
            margin: 0,
            textAlign: "center",
          }}
        >
          But do we sit with it?
        </p>
        <div style={{ height: 56 }} />
        <DyeRule />
      </Column>
      <Signature />
    </>
  );
}

function MostApps() {
  return (
    <>
      <Ground glowAt="50% 40%" />
      <Column pad="150px 150px 260px">
        <Sub size={44}>Most apps help you read more.</Sub>
        <div style={{ height: 70 }} />
        <p
          style={{
            color: GHOST,
            fontFamily: F.ui,
            fontSize: 64,
            fontWeight: 500,
            letterSpacing: 1,
            margin: 0,
          }}
        >
          Faster. Further.
        </p>
      </Column>
      <Signature />
    </>
  );
}

function Slower() {
  return (
    <>
      <Ground glowAt="50% 46%" />
      <Column>
        <Headline size={72}>We wanted something slower.</Headline>
        <div style={{ height: 60 }} />
        <DyeRule />
        <div style={{ height: 50 }} />
        <p
          style={{
            color: C.cotton,
            fontFamily: F.text,
            fontSize: 50,
            fontStyle: "italic",
            margin: 0,
            textAlign: "center",
          }}
        >
          One surah at a time.
        </p>
      </Column>
      <Signature />
    </>
  );
}

function Understand() {
  return (
    <>
      <Ground glowAt="50% 50%" />
      <Column justify="flex-start" pad="132px 120px 0">
        <Headline size={64}>Understand it first.</Headline>
        <div style={{ height: 18 }} />
        <Sub size={30}>Its background, and the surah in brief.</Sub>
        <div style={{ height: 50 }} />
        <Device src="understand-why.png" width={360} />
      </Column>
      <Signature />
    </>
  );
}

function Write() {
  return (
    <>
      <Ground glowAt="62% 50%" />
      <AbsoluteFill
        style={{
          alignItems: "center",
          display: "flex",
          flexDirection: "row",
          gap: 56,
          justifyContent: "center",
          padding: "120px 110px 190px 130px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 430,
          }}
        >
          <Headline size={58} align="left">
            Then write what it means to you.
          </Headline>
          <div style={{ height: 36 }} />
          <DyeRule align="start" />
          <div style={{ height: 30 }} />
          <Sub size={32} align="left">
            Only you see it.
          </Sub>
        </div>
        <Device src="understand-write.png" width={330} />
      </AbsoluteFill>
      <Signature />
    </>
  );
}

function WeekLater() {
  return (
    <>
      <Ground glowAt="50% 48%" />
      <Column justify="flex-start" pad="150px 130px 0">
        <Sub size={40}>A week later, a gentle question:</Sub>
        <div style={{ height: 14 }} />
        <Headline size={62}>did you do what you wrote?</Headline>
        <div style={{ height: 70 }} />
        {/* The "A week on" card from Home, lifted out at a readable size. */}
        <Lifted
          src="followup-home.png"
          region={[66, 1426, 1038, 794]}
          width={760}
        />
      </Column>
      <Signature />
    </>
  );
}

function Close() {
  return (
    <>
      <Ground />
      <FaintDiamond size={520} top="40%" />
      <Column pad="150px 140px 150px">
        <Headline size={78}>Free. No ads. No AI.</Headline>
        <div style={{ height: 24 }} />
        <Sub size={40}>Real sources, credited.</Sub>
        <div style={{ height: 90 }} />
        <DyeRule />
        <div style={{ height: 90 }} />
        <MarkSvg width={110} />
        <div style={{ height: 26 }} />
        <span
          style={{
            color: C.cotton,
            fontFamily: F.ui,
            fontSize: 44,
            fontWeight: 600,
            letterSpacing: -0.4,
          }}
        >
          MindfulVerse
        </span>
        <div style={{ height: 14 }} />
        <span
          style={{
            color: FAINT,
            fontFamily: F.ui,
            fontSize: 32,
            fontWeight: 500,
          }}
        >
          mindfulverse.app
        </span>
      </Column>
    </>
  );
}

const SLIDES: Record<WhyId, () => ReactNode> = {
  "01-cover": Cover,
  "02-most-apps": MostApps,
  "03-slower": Slower,
  "04-understand": Understand,
  "05-write": Write,
  "06-week-later": WeekLater,
  "07-close": Close,
};

export function Why({ slide }: WhyProps) {
  const Slide = SLIDES[slide];
  return (
    <AbsoluteFill style={{ background: C.indigoDeep, overflow: "hidden" }}>
      <Fonts />
      <Slide />
    </AbsoluteFill>
  );
}
