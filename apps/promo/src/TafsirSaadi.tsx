// "Tafsir al-Sa'di": a 9:16 update in seven scenes. Ayat al-Kursi's Deeper
// look in Ibn Kathir, a tap to as-Sa'di in Arabic, a slow scroll through his
// words, a passage he explains together, the same tabs in Tadabbur and a
// theme session, then the credit and the close. Every screen is a capture of
// the running app (scripts/capture-tafsir.mjs); only the tap, the reveal
// and the scroll are made here, from those captures.
import type { ReactNode } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  staticFile,
  useCurrentFrame,
} from "remotion";

import {
  SAADI_CREDIT,
  TAFSIR_CREDIT,
} from "../../../packages/core/tafsirCredit";
import layout from "../public/screens/tafsir/layout.json";
import {
  C,
  F,
  Fonts,
  Mark,
  STATUS,
  Screen,
  TRANSLATION_CREDIT,
  Touch,
  VH,
  VW,
  beat,
  ease,
  prog,
  rise,
} from "./kit";
import { CRICKETS, SITE, levelCurve } from "./series/cards";
import {
  SceneStack,
  StagePhone,
  Zoom,
  fullWidth,
  startsOf,
  totalOf,
} from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const TAFSIR_FPS = 30;

/** Scene lengths in frames, scenes 1 to 7 (3, 4, 5, 5, 4, 4 and 4 s). */
const LENGTHS = [90, 120, 150, 150, 120, 120, 120] as const;
export const TAFSIR_DURATION = totalOf(LENGTHS);
const LAST_START = startsOf(LENGTHS)[LENGTHS.length - 1];

const screen = (name: string) => staticFile(`screens/tafsir/${name}.png`);
const italicFace = `@font-face{font-family:LiterataItalic;font-style:italic;src:url(${staticFile("fonts/literata-italic.woff2")}) format("woff2");font-display:block}`;

const W = 1080;
const PHONE = { width: 500, x: (W - 500) / 2, y: 520 };
const CAPTION_TOP = 250;
const ZOOM_SCALE = 2.2;
const ZOOM_X = (W - (VW - 16) * ZOOM_SCALE) / 2;

// ---- The light star look: pale stars in the top corner, above any words ----

const INNER = 0.7654;
function starPath(x: number, y: number, r: number): string {
  const points = Array.from({ length: 16 }, (_, k) => {
    const radius = k % 2 ? r * INNER : r;
    const angle = (k * Math.PI) / 8;
    return `${(x + radius * Math.cos(angle)).toFixed(2)} ${(y + radius * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join("L")}Z`;
}

const PITCH = 110;
const STARS = Array.from({ length: 8 }, (_, i) => ({
  column: i % 4,
  row: Math.floor(i / 4),
}));

function Ground() {
  return (
    <svg
      width={4 * PITCH}
      height={2 * PITCH}
      style={{ position: "absolute", right: -PITCH / 2, top: -PITCH / 2 }}
    >
      {STARS.map(({ column, row }) => {
        const x = (column + 0.5) * PITCH;
        const y = (row + 0.5) * PITCH;
        return (
          <path
            key={`${column}-${row}`}
            d={`${starPath(x, y, PITCH * 0.48)}${starPath(x, y, PITCH * 0.29)}`}
            fill="none"
            stroke="#b9c4ea"
            strokeWidth={1.6}
            opacity={Math.max(0, (column + 1) / 4 - row * 0.45 - 0.1)}
          />
        );
      })}
    </svg>
  );
}

function Brand({ f }: { f: number }) {
  return (
    <div
      style={{
        ...rise(f, 0, 14, 10),
        alignItems: "center",
        color: C.indigoDeep,
        display: "flex",
        fontFamily: F.ui,
        fontSize: 44,
        fontWeight: 600,
        gap: 18,
        left: 72,
        opacity: 1 - prog(f, LAST_START - 8, LAST_START + 4),
        position: "absolute",
        top: 70,
      }}
    >
      <Mark frame={f + 30} size={58} ground="transparent" ink={C.indigo} />
      MindfulVerse
    </div>
  );
}

// ---- Words ----

/** A caption in two lines: Outfit, then Literata italic. Together they are
 *  the storyboard's line, word for word. */
function Headline({
  t,
  plain,
  italic,
  top = CAPTION_TOP,
  centred = false,
}: {
  t: number;
  plain: string;
  italic: string;
  top?: number;
  centred?: boolean;
}) {
  return (
    <div
      style={{
        left: 80,
        position: "absolute",
        right: 80,
        textAlign: centred ? "center" : "left",
        top,
      }}
    >
      <div
        style={{
          ...rise(t, 6, 16),
          color: C.indigoDeep,
          fontFamily: F.ui,
          fontSize: 84,
          fontWeight: 600,
          letterSpacing: "-0.035em",
          lineHeight: 1.04,
        }}
      >
        {plain}
      </div>
      <div
        style={{
          ...rise(t, 14, 16),
          color: C.indigo,
          fontFamily: "LiterataItalic, serif",
          fontSize: 90,
          fontStyle: "italic",
          letterSpacing: "-0.02em",
          lineHeight: 1.14,
        }}
      >
        {italic}
      </div>
    </div>
  );
}

/** Source credits, small at the bottom, while their text is on screen. */
function Credits({
  t,
  from = 10,
  to = 9999,
  children,
}: {
  t: number;
  from?: number;
  to?: number;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        ...beat(t, from, to),
        bottom: 44,
        color: C.inkFaint,
        fontFamily: F.ui,
        fontSize: 24,
        fontWeight: 500,
        left: 80,
        lineHeight: 1.35,
        position: "absolute",
        right: 80,
        textAlign: "center",
        textWrap: "balance",
      }}
    >
      {children}
    </div>
  );
}

// ---- Screens built from the captures ----

/** The tap on the As-Sa'di tab, in scene 3. */
const TAP = 40;
/** Where as-Sa'di's text starts on the screen: above it the tabs switch at
 *  once; below it his Arabic comes in from the right, as it reads. */
const TEXT_TOP = layout.arabic.y - 10;
const FULL = { inset: 0, position: "absolute" } as const;

function Switch({ t }: { t: number }) {
  const tabs = prog(t, TAP + 6, TAP + 12);
  const edge = prog(t, TAP + 14, TAP + 60, ease.inOut) * 130 - 15;
  return (
    <>
      <Screen src={screen("ibn-kathir")} />
      <div
        style={{
          ...FULL,
          clipPath: `inset(0 0 ${VH - TEXT_TOP}px 0)`,
          opacity: tabs,
        }}
      >
        <Screen src={screen("saadi")} />
      </div>
      <div
        style={{
          ...FULL,
          background: C.cotton,
          clipPath: `inset(${STATUS + TEXT_TOP}px 0 0 0)`,
          opacity: prog(t, TAP + 6, TAP + 16),
        }}
      />
      <div
        style={{
          ...FULL,
          WebkitMaskImage: `linear-gradient(to left, #000 ${edge}%, transparent ${edge + 15}%)`,
          clipPath: `inset(${STATUS + TEXT_TOP}px 0 0 0)`,
        }}
      >
        <Screen src={screen("saadi")} />
      </div>
      <Touch f={t} at={TAP} rect={layout.saadiTab} />
    </>
  );
}

/** The sheet scrolled `by` px: its body moves, its title stays. Below the
 *  last captured line, the rest of his text is the tall capture of it. */
function Scrolled({ by }: { by: number }) {
  const body = layout.body.y;
  return (
    <>
      <Screen src={screen("saadi")} />
      <div
        style={{
          background: C.cotton,
          height: VH - body,
          left: 0,
          overflow: "hidden",
          position: "absolute",
          top: STATUS + body,
          width: VW,
        }}
      >
        <Img
          src={screen("saadi")}
          style={{ left: 0, position: "absolute", top: -body - by, width: VW }}
        />
        <Img
          src={screen("saadi-strip")}
          style={{
            left: layout.strip.x,
            position: "absolute",
            top: layout.arabic.y - body - by,
            width: layout.strip.w,
          }}
        />
      </div>
    </>
  );
}

/** The website, in a plain browser frame. */
function Browser({ t }: { t: number }) {
  const p = prog(t, 0, 24, ease.drawer);
  const width = 940;
  const bar = 34;
  return (
    <div
      style={{
        background: C.raised,
        borderRadius: 18,
        boxShadow: "0 0 0 2px #d5d9e6, 0 40px 90px rgba(16,20,40,0.2)",
        left: 70,
        overflow: "hidden",
        position: "absolute",
        top: 500,
        transform: `translateX(${(1 - p) * 760}px) scale(${1 + prog(t, 24, 120) * 0.02})`,
        width,
      }}
    >
      <div
        style={{
          alignItems: "center",
          background: "#e9ecf3",
          display: "flex",
          gap: 9,
          height: bar,
          paddingLeft: 18,
        }}
      >
        {["a", "b", "c"].map((k) => (
          <span
            key={k}
            style={{
              background: C.line,
              borderRadius: 6,
              height: 12,
              width: 12,
            }}
          />
        ))}
      </div>
      <Img
        src={screen("desktop-session")}
        style={{ display: "block", width }}
      />
    </div>
  );
}

// ---- Scenes ----

function S1Verse({ t }: SceneProps) {
  const push = prog(t, 24, 100, ease.inOut) * 0.03;
  return (
    <>
      <Headline t={t} plain="Two ways" italic="to go deeper" />
      <AbsoluteFill
        style={{ transform: `scale(${1 + push})`, transformOrigin: "50% 70%" }}
      >
        <StagePhone t={t} from="below" place={PHONE}>
          <Screen src={screen("reader")} />
        </StagePhone>
      </AbsoluteFill>
      <Credits t={t}>{TRANSLATION_CREDIT}</Credits>
    </>
  );
}

function S2IbnKathir({ t }: SceneProps) {
  return (
    <>
      <Headline t={t} plain="Ibn Kathir," italic="in English" />
      <StagePhone t={t} place={PHONE}>
        <Screen src={screen("reader")} />
        <Screen
          src={screen("ibn-kathir")}
          y={(1 - prog(t, 8, 30, ease.drawer)) * 200}
          opacity={prog(t, 8, 22)}
        />
      </StagePhone>
      <Zoom
        crop={fullWidth(layout.tabs.y - 8, 250)}
        scale={ZOOM_SCALE}
        x={ZOOM_X}
        y={1040}
        t={t}
        at={44}
      >
        <Screen src={screen("ibn-kathir")} />
      </Zoom>
      <Credits t={t}>{TAFSIR_CREDIT}</Credits>
    </>
  );
}

function S3Saadi({ t }: SceneProps) {
  return (
    <>
      <Headline t={t} plain="Now as-Sa’di," italic="in Arabic" />
      <StagePhone t={t} place={PHONE}>
        <Switch t={t} />
      </StagePhone>
      <Zoom
        crop={fullWidth(layout.tabs.y - 8, 290)}
        scale={ZOOM_SCALE}
        x={ZOOM_X}
        y={1000}
        t={t}
        at={4}
        until={132}
      >
        <Switch t={t} />
      </Zoom>
      <Credits t={t} from={-20} to={TAP + 14}>
        {TAFSIR_CREDIT}
      </Credits>
      <Credits t={t} from={TAP + 14}>
        {SAADI_CREDIT}
      </Credits>
    </>
  );
}

function S4Scroll({ t }: SceneProps) {
  const by = prog(t, 8, 150, ease.inOut) * 900;
  return (
    <>
      <Headline t={t} plain="His own words," italic="unchanged" />
      <StagePhone t={t} place={PHONE}>
        <Scrolled by={by} />
      </StagePhone>
      <Zoom
        crop={fullWidth(layout.arabic.y + 40, 270)}
        scale={ZOOM_SCALE}
        x={ZOOM_X}
        y={1010}
        t={t}
        at={22}
      >
        <Scrolled by={by} />
      </Zoom>
      <Credits t={t} from={-20}>
        {SAADI_CREDIT}
      </Credits>
    </>
  );
}

function S5Group({ t }: SceneProps) {
  const top = layout.groupHeading.y - 10;
  return (
    <>
      <Headline t={t} plain="Verses explained" italic="together" />
      <StagePhone t={t} place={PHONE}>
        <Scrolled by={900} />
        <Screen src={screen("group")} opacity={prog(t, 4, 16)} />
      </StagePhone>
      <Zoom
        crop={fullWidth(top, layout.group.y + 190 - top)}
        scale={ZOOM_SCALE}
        x={ZOOM_X}
        y={1000}
        t={t}
        at={20}
      >
        <Screen src={screen("group")} />
      </Zoom>
      <Credits t={t} from={-20}>
        {SAADI_CREDIT}
      </Credits>
    </>
  );
}

function S6Everywhere({ t }: SceneProps) {
  return (
    <>
      <Headline t={t} plain="In Tadabbur and" italic="theme sessions too" />
      <Browser t={t} />
      <StagePhone
        t={t - 10}
        from="below"
        place={{ width: 340, x: 660, y: 880 - prog(t, 30, 120) * 20 }}
      >
        <Screen src={screen("tadabbur")} />
      </StagePhone>
      <Credits t={t} from={-20}>
        {SAADI_CREDIT}
        <br />
        {TRANSLATION_CREDIT}
      </Credits>
    </>
  );
}

const CREDIT_UNTIL = 54;

function S7Close({ t }: SceneProps) {
  const end = t - CREDIT_UNTIL + 6;
  return (
    <>
      <div style={{ opacity: 1 - prog(t, CREDIT_UNTIL - 10, CREDIT_UNTIL) }}>
        <Headline
          t={t}
          plain="Tafsir al-Sa’di,"
          italic="from QuranEnc"
          top={700}
          centred
        />
        <div
          style={{
            ...rise(t, 22, 16),
            color: C.inkSoft,
            fontFamily: F.ui,
            fontSize: 32,
            fontWeight: 500,
            left: 110,
            lineHeight: 1.4,
            position: "absolute",
            right: 110,
            textAlign: "center",
            textWrap: "balance",
            top: 960,
          }}
        >
          {SAADI_CREDIT}
        </div>
      </div>
      {end > 0 && (
        <AbsoluteFill>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              left: 0,
              position: "absolute",
              right: 0,
              top: 540,
            }}
          >
            <Mark frame={end} size={250} />
          </div>
          <div
            style={{
              ...rise(end, 14, 16),
              color: C.indigoDeep,
              fontFamily: F.ui,
              fontSize: 88,
              fontWeight: 600,
              left: 0,
              letterSpacing: "-0.03em",
              position: "absolute",
              right: 0,
              textAlign: "center",
              top: 860,
            }}
          >
            Read it in MindfulVerse
          </div>
          <div
            style={{
              ...rise(end, 28, 16),
              color: C.indigo,
              fontFamily: F.ui,
              fontSize: 60,
              fontWeight: 600,
              left: 0,
              position: "absolute",
              right: 0,
              textAlign: "center",
              top: 1000,
            }}
          >
            {SITE}
          </div>
        </AbsoluteFill>
      )}
    </>
  );
}

const SCENES: Scene[] = [
  S1Verse,
  S2IbnKathir,
  S3Saadi,
  S4Scroll,
  S5Group,
  S6Everywhere,
  S7Close,
];

/** The series' night crickets, soft, faded in and out. */
const cricketsVolume = levelCurve([
  [0, 0],
  [30, 0.6],
  [TAFSIR_DURATION - 45, 0.6],
  [TAFSIR_DURATION, 0],
]);

export function TafsirSaadi() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Fonts />
      <style>{italicFace}</style>
      <Ground />
      <Brand f={f} />
      <SceneStack scenes={SCENES} lengths={LENGTHS} credit={false} />
      {/* Mixkit, no attribution required (public/audio/CREDITS.md). */}
      <Audio src={CRICKETS} volume={cricketsVolume} />
    </AbsoluteFill>
  );
}
