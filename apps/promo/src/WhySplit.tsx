// Two carousels (1080x1350) and a Reel (1080x1920) about MindfulVerse:
//   Post 1, "Why": hook, the gap, understand it, a week later, close.
//   Post 2, "What's inside": cover, then one feature a slide, close.
// Each screen slide shows ONE thing from a real capture of the live app
// (scripts/capture-why2.mjs), zoomed so it reads on a phone, with a soft glow.
// Same quiet system as Why.tsx: deep indigo, faint adire, a diamond-cornered
// frame, the mark at the bottom.
import type { ReactNode } from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Series,
  staticFile,
  useCurrentFrame,
} from "remotion";

import { C, F } from "./brand";
import { Fonts } from "./kit";
import {
  Column,
  DyeRule,
  FAINT,
  FaintDiamond,
  Ground,
  Headline,
  Lifted,
  MarkSvg,
  SOFT,
  Signature,
  Sub,
} from "./Why";

type Region = [number, number, number, number];

/** Each focus: the capture, the part of it to show, and its words. */
interface Focus {
  title: string;
  body: string;
  crops: { src: string; region: Region; fade?: boolean }[];
}

const FOCUS = {
  checkin: {
    body: "Check‑in pairs a feeling with verses for it.",
    crops: [
      { region: [36, 340, 1098, 620], src: "why2-checkin-chips.png" },
      { region: [36, 1296, 1098, 920], src: "why2-checkin.png" },
    ],
    title: "Start with how you feel.",
  },
  circles: {
    body: "One surah, a portion a week, questions to share.",
    crops: [{ region: [96, 730, 980, 548], src: "why2-circles.png" }],
    title: "Read together in a circle.",
  },
  deeper: {
    body: "Plus a short explanation, Ibn Kathir and related verses.",
    crops: [{ region: [36, 930, 1098, 400], src: "why2-deeper-top.png" }],
    title: "Word by word, on any verse.",
  },
  themes: {
    body: "A few verses on patience, gratitude, mercy and more.",
    crops: [{ region: [24, 1520, 1122, 462], src: "why2-themes.png" }],
    title: "Or start with a theme.",
  },
  topics: {
    body: "Search the titled passages, from patience to prayer.",
    crops: [{ region: [24, 470, 1122, 690], src: "why2-topics.png" }],
    title: "Find a topic across the Qur’an.",
  },
  understand: {
    body: "Why it was revealed, then the whole surah in brief.",
    crops: [
      { fade: true, region: [36, 40, 1098, 1380], src: "why2-understand.png" },
    ],
    title: "Understand it first.",
  },
  weekLater: {
    body: "A week later, MindfulVerse asks if you did.",
    crops: [{ region: [66, 1636, 1038, 400], src: "followup-home.png" }],
    title: "Write what it means to you.",
  },
} satisfies Record<string, Focus>;
type FocusId = keyof typeof FOCUS;

const GLOW =
  "0 0 0 3px rgba(185, 196, 236, 0.55), 0 0 70px rgba(185, 196, 236, 0.32)";

/** A lifted crop with a soft highlight glow around it. */
function Glowing({
  src,
  region,
  width,
  zoom = 1,
  fade = false,
}: {
  src: string;
  region: Region;
  width: number;
  zoom?: number;
  fade?: boolean;
}) {
  return (
    <div
      style={{
        borderRadius: 28,
        boxShadow: GLOW,
        transform: `scale(${zoom})`,
      }}
    >
      <Lifted src={src} region={region} width={width} fade={fade} />
    </div>
  );
}

/** Crop width that keeps every crop of a slide inside `maxH`. */
function fitWidth(
  crops: Focus["crops"],
  maxW: number,
  maxH: number,
  gap: number
) {
  const ratio = crops.reduce((sum, c) => sum + c.region[3] / c.region[2], 0);
  return Math.min(maxW, (maxH - gap * (crops.length - 1)) / ratio);
}

// ---- Carousel slides (1080x1350) ----

function FocusSlide({ id }: { id: FocusId }) {
  const f: Focus = FOCUS[id];
  const gap = 26;
  const width = fitWidth(f.crops, 820, 800, gap);
  return (
    <>
      <Ground glowAt="50% 56%" />
      <Column pad="96px 120px 200px" gap={0}>
        <Headline size={58}>{f.title}</Headline>
        <div style={{ height: 14 }} />
        <Sub size={30}>{f.body}</Sub>
        <div style={{ height: 50 }} />
        <div style={{ display: "flex", flexDirection: "column", gap }}>
          {f.crops.map((c) => (
            <Glowing
              key={c.src}
              src={c.src}
              region={c.region}
              width={width}
              fade={c.fade}
            />
          ))}
        </div>
      </Column>
      <Signature />
    </>
  );
}

function Hook() {
  return (
    <>
      <Ground />
      <FaintDiamond size={640} />
      <Column pad="150px 130px 230px">
        <Headline size={82}>
          When did a verse last stay with you all day?
        </Headline>
        <div style={{ height: 60 }} />
        <DyeRule />
      </Column>
      <Signature />
    </>
  );
}

function GapSlide() {
  return (
    <>
      <Ground glowAt="50% 44%" />
      <Column pad="150px 150px 250px">
        <Headline size={66}>Reading a surah is one thing.</Headline>
        <div style={{ height: 54 }} />
        <DyeRule />
        <div style={{ height: 50 }} />
        <Italic size={46}>
          Understanding it, and letting it change your day, is another.
        </Italic>
      </Column>
      <Signature />
    </>
  );
}

function InsideCover() {
  return (
    <>
      <Ground />
      <FaintDiamond size={620} />
      <Column>
        <Headline size={86}>What’s inside MindfulVerse</Headline>
        <div style={{ height: 60 }} />
        <DyeRule />
      </Column>
      <Signature />
    </>
  );
}

function Italic({ children, size }: { children: ReactNode; size: number }) {
  return (
    <p
      style={{
        color: SOFT,
        fontFamily: F.text,
        fontSize: size,
        fontStyle: "italic",
        lineHeight: 1.4,
        margin: 0,
        textAlign: "center",
        textWrap: "balance",
      }}
    >
      {children}
    </p>
  );
}

function CloseBlock({ big = false }: { big?: boolean }) {
  return (
    <>
      <Headline size={big ? 84 : 74}>Free. No ads. No AI writing.</Headline>
      <div style={{ height: 70 }} />
      <DyeRule />
      <div style={{ height: 70 }} />
      <MarkSvg width={big ? 120 : 100} />
      <div style={{ height: 22 }} />
      <span
        style={{
          color: C.cotton,
          fontFamily: F.ui,
          fontSize: big ? 48 : 42,
          fontWeight: 600,
          letterSpacing: -0.4,
        }}
      >
        MindfulVerse
      </span>
      <div style={{ height: 12 }} />
      <span
        style={{
          color: FAINT,
          fontFamily: F.ui,
          fontSize: big ? 36 : 31,
          fontWeight: 500,
        }}
      >
        mindfulverse.app
      </span>
      <div style={{ height: big ? 90 : 70 }} />
      <p
        style={{
          color: FAINT,
          fontFamily: F.text,
          fontSize: big ? 24 : 21,
          lineHeight: 1.5,
          margin: 0,
          maxWidth: 760,
          opacity: 0.85,
          textAlign: "center",
          textWrap: "balance",
        }}
      >
        Sources: The Clear Quran by Talal Itani, Ibn Kathir,{" "}
        <span style={{ whiteSpace: "nowrap" }}>Tafhim al-Qur&apos;an</span> by
        Maududi, Al-Mukhtasar, the Quranic Universal Library.
      </p>
    </>
  );
}

function CloseSlide() {
  return (
    <>
      <Ground />
      <FaintDiamond size={540} top="38%" />
      <Column pad="140px 130px 140px">
        <CloseBlock />
      </Column>
    </>
  );
}

export const POST1_IDS = [
  "01-hook",
  "02-gap",
  "03-understand",
  "04-week-later",
  "05-close",
] as const;
export const POST2_IDS = [
  "01-cover",
  "02-checkin",
  "03-deeper-look",
  "04-themes",
  "05-topics",
  "06-circles",
  "07-close",
] as const;
export type SplitId =
  | `p1-${(typeof POST1_IDS)[number]}`
  | `p2-${(typeof POST2_IDS)[number]}`;

const SLIDES: Record<SplitId, () => ReactNode> = {
  "p1-01-hook": Hook,
  "p1-02-gap": GapSlide,
  "p1-03-understand": () => <FocusSlide id="understand" />,
  "p1-04-week-later": () => <FocusSlide id="weekLater" />,
  "p1-05-close": CloseSlide,
  "p2-01-cover": InsideCover,
  "p2-02-checkin": () => <FocusSlide id="checkin" />,
  "p2-03-deeper-look": () => <FocusSlide id="deeper" />,
  "p2-04-themes": () => <FocusSlide id="themes" />,
  "p2-05-topics": () => <FocusSlide id="topics" />,
  "p2-06-circles": () => <FocusSlide id="circles" />,
  "p2-07-close": CloseSlide,
};

export interface SplitProps {
  slide: SplitId;
  [key: string]: unknown;
}

export function WhySplit({ slide }: SplitProps) {
  const Slide = SLIDES[slide];
  return (
    <AbsoluteFill style={{ background: C.indigoDeep, overflow: "hidden" }}>
      <Fonts />
      <Slide />
    </AbsoluteFill>
  );
}

// ---- Reel (1080x1920, 30 fps) ----

export const REEL_FPS = 30;
const SCENES = [
  { frames: 96, kind: "hook" },
  { frames: 108, kind: "gap" },
  { focus: "understand", frames: 108, kind: "focus" },
  { focus: "weekLater", frames: 102, kind: "focus" },
  { frames: 66, kind: "inside" },
  { focus: "checkin", frames: 90, kind: "focus" },
  { focus: "deeper", frames: 84, kind: "focus" },
  { focus: "topics", frames: 84, kind: "focus" },
  { focus: "circles", frames: 90, kind: "focus" },
  { frames: 120, kind: "close" },
] as const;
export const REEL_DURATION = SCENES.reduce((n, s) => n + s.frames, 0);
const FADE = 10;

const ease = (t: number, from: number, to: number) =>
  interpolate(t, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/** Fades a scene in and out, and lifts each line in after the last. */
function useScene(frames: number) {
  const t = useCurrentFrame();
  const scene = Math.min(ease(t, 0, FADE), 1 - ease(t, frames - FADE, frames));
  const line = (i: number) => {
    const p = ease(t, 6 + i * 9, 24 + i * 9);
    return { opacity: p, transform: `translateY(${(1 - p) * 28}px)` };
  };
  const zoom = interpolate(t, [0, frames], [1, 1.04]);
  return { line, scene, zoom };
}

function ReelText({ title, body }: { title: string; body?: string }) {
  return (
    <>
      <Headline size={70}>{title}</Headline>
      {body ? (
        <>
          <div style={{ height: 18 }} />
          <Sub size={38}>{body}</Sub>
        </>
      ) : null}
    </>
  );
}

function ReelFocus({ id, frames }: { id: FocusId; frames: number }) {
  const { line, scene, zoom } = useScene(frames);
  const f: Focus = FOCUS[id];
  const gap = 28;
  const width = fitWidth(f.crops, 900, 1080, gap);
  return (
    <AbsoluteFill style={{ opacity: scene }}>
      <Ground glowAt="50% 54%" />
      <Column pad="160px 90px 330px">
        <div style={line(0)}>
          <Headline size={70}>{f.title}</Headline>
        </div>
        <div style={{ height: 18 }} />
        <div style={line(1)}>
          <Sub size={38}>{f.body}</Sub>
        </div>
        <div style={{ height: 64 }} />
        <div
          style={{ ...line(2), display: "flex", flexDirection: "column", gap }}
        >
          {f.crops.map((c) => (
            <Glowing
              key={c.src}
              src={c.src}
              region={c.region}
              width={width}
              zoom={zoom}
              fade={c.fade}
            />
          ))}
        </div>
      </Column>
      <ReelSignature />
    </AbsoluteFill>
  );
}

function ReelSignature() {
  return (
    <div
      style={{
        inset: 0,
        position: "absolute",
        transform: "translateY(-150px)",
      }}
    >
      <Signature />
    </div>
  );
}

function ReelWords({
  frames,
  children,
}: {
  frames: number;
  children: (line: (i: number) => object) => ReactNode;
}) {
  const { line, scene } = useScene(frames);
  return (
    <AbsoluteFill style={{ opacity: scene }}>
      <Ground />
      <FaintDiamond size={760} />
      <Column pad="200px 110px 320px">{children(line)}</Column>
      <ReelSignature />
    </AbsoluteFill>
  );
}

function ReelClose({ frames }: { frames: number }) {
  const { line, scene } = useScene(frames);
  return (
    <AbsoluteFill style={{ opacity: scene }}>
      <Ground />
      <FaintDiamond size={640} top="40%" />
      <Column pad="200px 100px 280px">
        <div
          style={{
            ...line(0),
            alignItems: "center",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <CloseBlock big />
        </div>
      </Column>
      <p
        style={{
          ...line(2),
          bottom: 150,
          color: FAINT,
          fontFamily: F.ui,
          fontSize: 24,
          left: 0,
          margin: 0,
          position: "absolute",
          right: 0,
          textAlign: "center",
        }}
      >
        Nasheed: “Alhamdulillah” by Jawad Syed, CC BY 3.0
      </p>
    </AbsoluteFill>
  );
}

export interface ReelProps {
  withNasheed: boolean;
  [key: string]: unknown;
}

export function WhyReel({ withNasheed }: ReelProps) {
  return (
    <AbsoluteFill style={{ background: C.indigoDeep, overflow: "hidden" }}>
      <Fonts />
      {/* Vocals-only nasheed, CC BY 3.0 (public/audio/CREDITS.md). */}
      {withNasheed ? (
        <Audio
          src={staticFile("audio/alhamdulillah-jawad-syed.m4a")}
          volume={(f) =>
            interpolate(
              f,
              [0, 24, REEL_DURATION - 60, REEL_DURATION],
              [0, 0.85, 0.85, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            )
          }
        />
      ) : null}
      <Series>
        {SCENES.map((s, i) => (
          // oxlint-disable-next-line react/no-array-index-key -- a fixed scene list
          <Series.Sequence key={i} durationInFrames={s.frames}>
            {s.kind === "focus" ? (
              <ReelFocus id={s.focus} frames={s.frames} />
            ) : s.kind === "hook" ? (
              <ReelWords frames={s.frames}>
                {(line) => (
                  <div style={line(0)}>
                    <ReelText title="When did a verse last stay with you all day?" />
                  </div>
                )}
              </ReelWords>
            ) : s.kind === "gap" ? (
              <ReelWords frames={s.frames}>
                {(line) => (
                  <>
                    <div style={line(0)}>
                      <ReelText title="Reading a surah is one thing." />
                    </div>
                    <div style={{ height: 56 }} />
                    <div style={line(1)}>
                      <Italic size={52}>
                        Understanding it, and letting it change your day, is
                        another.
                      </Italic>
                    </div>
                  </>
                )}
              </ReelWords>
            ) : s.kind === "inside" ? (
              <ReelWords frames={s.frames}>
                {(line) => (
                  <div style={line(0)}>
                    <ReelText title="What’s inside" />
                  </div>
                )}
              </ReelWords>
            ) : (
              <ReelClose frames={s.frames} />
            )}
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
}
