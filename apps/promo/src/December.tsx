// What's new, December: Listen (four reciters, the lit word, the page
// following), others' reflections from QuranReflect, the 7-day Khatm plan
// and similar wording, on the adire night cloth of the flyers. Every phone
// screen is a screencast of the live site (scripts/capture-december.mjs),
// recorded with Chrome muted; the reflections in it are invented examples.
// No recitation is heard: the only sound is a soft pad made with FFmpeg.
import type { CSSProperties, ReactNode } from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";

import khatmMarks from "../public/screens/december/khatm.json";
import listenMarks from "../public/screens/december/listen.json";
import reflectionsMarks from "../public/screens/december/reflections.json";
import { bandTile, clothTile } from "./brand";
import {
  C,
  Credit,
  F,
  Fonts,
  Mark,
  Phone,
  STATUS,
  TRANSLATION_CREDIT,
  VW,
  beat,
  ease,
  prog,
  rise,
} from "./kit";

export const DECEMBER_FPS = 30;

const NIGHT = "#10163a";
const NIGHT_LOW = "#0b0f2a";
const CREAM = "#faf6ea";
const LAVENDER = "#b5c2ef";
const SOFT = "#d6d9ea";

/** Scene lengths in frames: hook, listen, reflections, khatm, similar, end. */
const LENGTHS = [105, 470, 330, 360, 300, 180] as const;
const OV = 10;
const STARTS = LENGTHS.map((_, i) =>
  LENGTHS.slice(0, i).reduce((a, b) => a + b, 0)
);
export const DECEMBER_DURATION = LENGTHS.reduce((a, b) => a + b, 0);

interface Layout {
  square: boolean;
  x: number;
  textW: number;
  tagY: number;
  head: number;
  sub: number;
  phone: { x: number; y: number; width: number };
  creditY: number;
}

const VERTICAL: Layout = {
  creditY: 1862,
  head: 100,
  phone: { width: 540, x: 270, y: 650 },
  square: false,
  sub: 40,
  tagY: 150,
  textW: 888,
  x: 96,
};

const SQUARE: Layout = {
  creditY: 1012,
  head: 72,
  phone: { width: 410, x: 612, y: 64 },
  square: true,
  sub: 31,
  tagY: 150,
  textW: 480,
  x: 72,
};

const FPS = DECEMBER_FPS;

// ---- The night cloth ----

function Cloth({ L }: { L: Layout }) {
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${NIGHT} 0%, ${NIGHT} 55%, ${NIGHT_LOW} 100%)`,
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage: clothTile(LAVENDER, 0.1, L.square ? 70 : 88),
          maskImage:
            "linear-gradient(180deg, #000 0%, #000 60%, transparent 100%)",
        }}
      />
      <div
        style={{
          backgroundImage: bandTile(C.indigo, CREAM, L.square ? 26 : 34),
          backgroundRepeat: "repeat-x",
          height: L.square ? 26 : 34,
          left: 0,
          position: "absolute",
          right: 0,
          top: 0,
        }}
      />
    </AbsoluteFill>
  );
}

function Diamond({ size, color }: { size: number; color: string }) {
  return (
    <div
      style={{
        background: color,
        borderRadius: size * 0.12,
        flex: "none",
        height: size,
        transform: "rotate(45deg)",
        width: size,
      }}
    />
  );
}

function Tag({
  t,
  L,
  children,
}: {
  t: number;
  L: Layout;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        ...rise(t, 4, 14, 16),
        alignItems: "center",
        color: LAVENDER,
        display: "flex",
        fontFamily: F.ui,
        fontSize: L.square ? 32 : 42,
        fontWeight: 500,
        gap: L.square ? 18 : 24,
        left: L.x,
        position: "absolute",
        top: L.tagY,
      }}
    >
      <Diamond size={L.square ? 14 : 18} color={LAVENDER} />
      {children}
    </div>
  );
}

/** An Outfit line and a Literata italic line, as on the flyers. */
function Headline({
  t,
  L,
  plain,
  italic,
  top,
  scale = 1,
}: {
  t: number;
  L: Layout;
  plain: string;
  italic: string;
  top?: number;
  scale?: number;
}) {
  const size = L.head * scale;
  return (
    <div
      style={{
        left: L.x,
        position: "absolute",
        top: top ?? L.tagY + (L.square ? 62 : 84),
        width: L.textW,
      }}
    >
      <div
        style={{
          ...rise(t, 8, 16),
          color: CREAM,
          fontFamily: F.ui,
          fontSize: size,
          fontWeight: 600,
          letterSpacing: "-0.035em",
          lineHeight: 1.02,
        }}
      >
        {plain}
      </div>
      <div
        style={{
          ...rise(t, 16, 16),
          color: LAVENDER,
          fontFamily: "LiterataItalic, serif",
          fontSize: size * 1.06,
          fontStyle: "italic",
          letterSpacing: "-0.02em",
          lineHeight: 1.12,
        }}
      >
        {italic}
      </div>
    </div>
  );
}

function Sub({
  t,
  L,
  from,
  to = 9999,
  top,
  children,
}: {
  t: number;
  L: Layout;
  from: number;
  to?: number;
  top?: number;
  children: ReactNode;
}) {
  return (
    <div
      style={
        {
          ...beat(t, from, to),
          color: SOFT,
          fontFamily: "OutfitText, sans-serif",
          fontSize: L.sub,
          left: L.x,
          lineHeight: 1.4,
          position: "absolute",
          textWrap: "pretty",
          top: top ?? L.tagY + (L.square ? 290 : 362),
          width: L.square ? L.textW : 860,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

function NightCredit({
  L,
  children,
  opacity = 1,
}: {
  L: Layout;
  children: ReactNode;
  opacity?: number;
}) {
  return (
    <Credit
      color="#8f97bf"
      style={{
        fontSize: L.square ? 20 : 26,
        left: L.x,
        opacity,
        position: "absolute",
        right: L.square ? 480 : L.x,
        top: L.creditY,
      }}
    >
      {children}
    </Credit>
  );
}

// ---- Phone with a screencast ----

/** A take from the live site, `from` seconds into it at scene frame 0. */
function Take({ name, from }: { name: string; from: number }) {
  return (
    <OffthreadVideo
      muted
      src={staticFile(`screens/december/${name}.mp4`)}
      startFrom={Math.round(from * FPS)}
      style={{ left: 0, position: "absolute", top: STATUS, width: VW }}
    />
  );
}

interface Tap {
  t: number;
  x: number;
  y: number;
}

/** Rings where the capture tapped, `from` seconds into the take at frame 0. */
function Taps({ t, taps, from }: { t: number; taps: Tap[]; from: number }) {
  return (
    <>
      {taps.map((tap) => {
        const at = (tap.t - from) * FPS;
        const land = prog(t, at - 6, at + 2);
        const lift = prog(t, at + 6, at + 22);
        if (t < at - 6 || lift >= 1) {
          return null;
        }
        return (
          <div
            key={tap.t}
            style={{
              background: C.indigo,
              border: `2px solid ${C.cotton}`,
              borderRadius: 24,
              height: 48,
              left: tap.x - 24,
              opacity: land * 0.38 * (1 - lift),
              position: "absolute",
              top: STATUS + tap.y - 24,
              transform: `scale(${0.7 + land * 0.3 + lift * 0.5})`,
              width: 48,
            }}
          />
        );
      })}
    </>
  );
}

function StagePhone({
  t,
  L,
  children,
}: {
  t: number;
  L: Layout;
  children: ReactNode;
}) {
  const p = prog(t, 0, 24, ease.drawer);
  return (
    <Phone
      x={L.phone.x}
      y={L.phone.y}
      width={L.phone.width}
      style={{ transform: `translateY(${(1 - p) * 380}px)` }}
    >
      {children}
    </Phone>
  );
}

// ---- Scenes ----

interface SceneProps {
  t: number;
  L: Layout;
}

function Brand({ t, L }: SceneProps) {
  const size = L.square ? 44 : 58;
  return (
    <div
      style={{
        ...rise(t, 0, 14, 10),
        alignItems: "center",
        color: CREAM,
        display: "flex",
        fontFamily: F.ui,
        fontSize: L.square ? 34 : 44,
        fontWeight: 600,
        gap: 18,
        left: L.x - 8,
        position: "absolute",
        top: L.square ? 70 : 72,
      }}
    >
      <Mark frame={t + 30} size={size} ground="transparent" ink={CREAM} />
      MindfulVerse
    </div>
  );
}

function Hook({ t, L: base }: SceneProps) {
  const L = { ...base, textW: base.square ? 936 : base.textW };
  const top = L.square ? 330 : 720;
  return (
    <>
      <Tag t={t} L={{ ...L, tagY: top - (L.square ? 80 : 110) }}>
        What’s new
      </Tag>
      <Headline
        t={t}
        L={L}
        plain="Four new things"
        italic="in MindfulVerse."
        top={top}
        scale={L.square ? 1.2 : 1.15}
      />
    </>
  );
}

const RECITERS = [
  { id: "sudais", name: "as-Sudais" },
  { id: "shuraym", name: "ash-Shuraym" },
  { id: "husary", name: "al-Husary" },
  { id: "minshawi", name: "al-Minshawi" },
] as const;

/** Cuts from the Listen take, in seconds: as-Sudais reciting from verse 1
 *  while the page follows, then a moment after each switch of reciter. */
const LISTEN_CUTS = [
  { from: 0.6, reciter: 0, to: 8 },
  {
    from: listenMarks.shuraym - 0.3,
    reciter: 1,
    to: listenMarks.shuraym + 2.3,
  },
  { from: listenMarks.husary - 0.3, reciter: 2, to: listenMarks.husary + 2.3 },
  {
    from: listenMarks.minshawi - 0.3,
    reciter: 3,
    to: listenMarks.minshawi + 2.6,
  },
] as const;
const CUT_STARTS = LISTEN_CUTS.map((_, i) =>
  LISTEN_CUTS.slice(0, i).reduce(
    (a, c) => a + Math.round((c.to - c.from) * FPS),
    0
  )
);

function Listen({ t, L }: SceneProps) {
  const cut = CUT_STARTS.filter((s) => t >= s).length - 1;
  const current = LISTEN_CUTS[Math.max(cut, 0)].reciter;
  const listShow = CUT_STARTS[1] - 50;
  return (
    <>
      <Tag t={t} L={L}>
        Listen
      </Tag>
      <Headline t={t} L={L} plain="Listen to" italic="the Qur’an." />
      <Sub t={t} L={L} from={28} to={listShow}>
        Each Arabic word lights up in turn, and the page follows along.
      </Sub>
      <div
        style={{
          ...beat(t, listShow + 4, 9999),
          display: "flex",
          flexWrap: "wrap",
          gap: L.square ? 8 : 12,
          left: L.x,
          position: "absolute",
          top: L.tagY + (L.square ? 290 : 362),
          width: L.square ? L.textW : 900,
        }}
      >
        <div
          style={{
            color: SOFT,
            fontFamily: "OutfitText, sans-serif",
            fontSize: L.sub,
            width: "100%",
          }}
        >
          Pick from four reciters.
        </div>
        {RECITERS.map((r, i) => {
          const lit = i === current && t >= listShow;
          return (
            <div
              key={r.id}
              style={{
                alignItems: "center",
                background: lit ? CREAM : "rgba(181,194,239,0.12)",
                borderRadius: 6,
                color: lit ? C.indigoDeep : SOFT,
                display: "flex",
                fontFamily: F.ui,
                fontSize: L.square ? 22 : 30,
                fontWeight: 500,
                gap: 12,
                padding: L.square ? "4px 10px" : "6px 14px",
              }}
            >
              <Diamond
                size={L.square ? 9 : 11}
                color={lit ? C.indigoDeep : LAVENDER}
              />
              {r.name}
            </div>
          );
        })}
      </div>
      <NightCredit L={L}>{TRANSLATION_CREDIT}</NightCredit>
      <StagePhone t={t} L={L}>
        {LISTEN_CUTS.map((c, i) => (
          <Sequence
            key={c.from}
            from={CUT_STARTS[i]}
            durationInFrames={Math.round((c.to - c.from) * FPS)}
            layout="none"
          >
            <Take name="listen" from={c.from} />
          </Sequence>
        ))}
        <Taps t={t} taps={listenMarks.taps} from={LISTEN_CUTS[0].from} />
      </StagePhone>
    </>
  );
}

const REFLECTIONS_FROM = 1.1;

function Reflections({ t, L }: SceneProps) {
  return (
    <>
      <Tag t={t} L={L}>
        Deeper look
      </Tag>
      <Headline t={t} L={L} plain="Reflections" italic="from others." />
      <Sub t={t} L={L} from={28}>
        See what others reflected on a verse, and read on QuranReflect.
      </Sub>
      <NightCredit L={{ ...L, creditY: L.creditY - (L.square ? 4 : 20) }}>
        From QuranReflect. Reflections and names shown are examples.
        <br />
        {TRANSLATION_CREDIT}
      </NightCredit>
      <StagePhone t={t} L={L}>
        <Take name="reflections" from={REFLECTIONS_FROM} />
        <Taps t={t} taps={reflectionsMarks.taps} from={REFLECTIONS_FROM} />
      </StagePhone>
    </>
  );
}

const KHATM_FROM = 0.3;

function Khatm({ t, L }: SceneProps) {
  const ramadan = (khatmMarks.ramadan - KHATM_FROM) * FPS;
  return (
    <>
      <Tag t={t} L={L}>
        Khatm plan
      </Tag>
      <Headline t={t} L={L} plain="Finish the Qur’an" italic="in a week." />
      <Sub t={t} L={L} from={28} to={ramadan}>
        Seven days, a manzil a day, next to the 30-day plan.
      </Sub>
      <Sub t={t} L={L} from={ramadan + 6}>
        The Islamic date shows under your first day. Start on the first of
        Ramadan.
      </Sub>
      <StagePhone t={t} L={L}>
        <Take name="khatm" from={KHATM_FROM} />
        <Taps t={t} taps={khatmMarks.taps} from={KHATM_FROM} />
      </StagePhone>
    </>
  );
}

const SIMILAR_FROM = 0.2;

function Similar({ t, L }: SceneProps) {
  return (
    <>
      <Tag t={t} L={L}>
        Similar wording
      </Tag>
      <Headline t={t} L={L} plain="Verses" italic="worded alike." />
      <Sub t={t} L={L} from={28}>
        In Deeper look, see where else the Qur’an says it almost the same way.
      </Sub>
      <NightCredit L={L}>{TRANSLATION_CREDIT}</NightCredit>
      <StagePhone t={t} L={L}>
        <Take name="similar" from={SIMILAR_FROM} />
      </StagePhone>
    </>
  );
}

function End({ t, L }: SceneProps) {
  const markSize = L.square ? 200 : 260;
  const head = L.head * (L.square ? 0.7 : 0.72);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
      }}
    >
      <div style={{ ...rise(t, 0, 18) }}>
        <Mark frame={t + 30} size={markSize} ground="transparent" ink={CREAM} />
      </div>
      <div
        style={{
          ...rise(t, 8, 18),
          color: CREAM,
          fontFamily: F.ui,
          fontSize: L.square ? 84 : 104,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          marginTop: L.square ? 20 : 28,
        }}
      >
        MindfulVerse
      </div>
      <div
        style={{
          ...rise(t, 24, 18),
          color: CREAM,
          fontFamily: F.ui,
          fontSize: head,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          lineHeight: 1.05,
          marginTop: L.square ? 56 : 90,
        }}
      >
        Faster and smoother,
      </div>
      <div
        style={{
          ...rise(t, 32, 18),
          color: LAVENDER,
          fontFamily: "LiterataItalic, serif",
          fontSize: head * 1.06,
          fontStyle: "italic",
          letterSpacing: "-0.02em",
          lineHeight: 1.12,
        }}
      >
        and still free.
      </div>
    </AbsoluteFill>
  );
}

const SCENES = [Hook, Listen, Reflections, Khatm, Similar, End] as const;

/** A soft pad, faded in and out; no recitation, no voice. */
function Pad() {
  const d = DECEMBER_DURATION;
  return (
    <Audio
      src={staticFile("audio/night-pad.m4a")}
      volume={(f) =>
        interpolate(f, [0, 45, d - 75, d], [0, 0.55, 0.55, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      }
    />
  );
}

const italicFace = `@font-face{font-family:LiterataItalic;font-style:italic;src:url(${staticFile("fonts/literata-italic.woff2")}) format("woff2");font-display:block}`;

export function December({ square = false }: { square?: boolean }) {
  const L = square ? SQUARE : VERTICAL;
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: NIGHT }}>
      <Fonts />
      <style>{italicFace}</style>
      <Cloth L={L} />
      {f < STARTS[SCENES.length - 1] && <Brand t={f} L={L} />}
      {SCENES.map((SceneAt, i) => {
        const start = STARTS[i];
        const from = i === 0 ? 0 : start - OV;
        const end = start + LENGTHS[i] + (i + 1 < SCENES.length ? OV : 0);
        const fadeIn =
          i === 0 ? 1 : prog(f, start - OV, start + OV, ease.inOut);
        const fadeOut =
          i + 1 < SCENES.length
            ? 1 - prog(f, end - 2 * OV, end, ease.inOut)
            : 1;
        return (
          <Sequence
            key={start}
            from={from}
            durationInFrames={end - from}
            layout="none"
          >
            <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>
              <SceneAt t={f - start} L={L} />
            </AbsoluteFill>
          </Sequence>
        );
      })}
      <Pad />
    </AbsoluteFill>
  );
}
