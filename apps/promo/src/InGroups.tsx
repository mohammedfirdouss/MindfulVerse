// "In groups": a 9:16, 106-second story on Az-Zumar 39:71-73. A man hears the
// imam recite at Isha; the verses play out as abstract gates (shadow, then
// gold light) with far-off groups walking towards them; later that night one
// word, zumaran, stays with him, and MindfulVerse shows him what it means.
// Fifteen scenes:
//   1-2   the masjid at night, Isha behind a faceless imam
//   3-6   39:71-73 in Arabic and English, over the two gates
//   7-8   the evening room, and the word زُمَرًا
//   9-10  MindfulVerse on 39:71, and About this surah
//   11-13 Ibn Kathir on the gates, and the eight gates
//   14-15 his reflection, and the close
// Verse text and Arabic come from apps/web/public/data/quran/39.json, the
// commentary from apps/web/public/data/tafsir/39.json; both verbatim. App
// screens are real captures with test data (scripts/capture-groups.mjs).
// No recitation audio: the only sound is night crickets, near silent under
// the verses.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
} from "remotion";

import surah39 from "../../web/public/data/quran/39.json";
import layout from "../public/screens/groups/layout.json";
import { C, F } from "./brand";
import {
  Fonts,
  Mark,
  Phone,
  STATUS,
  Screen,
  Touch,
  ease,
  prog,
  rise,
} from "./kit";
import type { Rect } from "./kit";
import { Narration, Note, Stage } from "./SitWith";
import { Character, LOOKS } from "./sitwith/Character";
import {
  DarkGate,
  EightGates,
  GateWorld,
  GoldGate,
  Procession,
} from "./sitwith/Gates";
import { MasjidInside, MasjidOutside } from "./sitwith/Masjid";
import { Room } from "./sitwith/Room";
import { SceneStack, TypedField, startsOf, totalOf } from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const GROUPS_FPS = 30;

/** Scene lengths in frames, scenes 1 to 15 (3,180 frames, 106 s). */
export const GROUPS_LENGTHS = [
  120, 180, 270, 300, 210, 390, 150, 180, 150, 210, 210, 270, 210, 180, 150,
] as const;
export const GROUPS_DURATION = totalOf(GROUPS_LENGTHS);

const shot = (name: string) => staticFile(`screens/groups/${name}.png`);

const SITE = "mindfulverse.app";
const TRANSLATION_CREDIT =
  "Translation: ClearQuran, Talal Itani (CC BY-NC-ND 4.0)";
const COMMENTARY_CREDIT =
  "Commentary: Tafsir Ibn Kathir (Abridged), Darussalam";

// ---- Verse text, exactly as in apps/web/public/data/quran/39.json ----

/** The Arabic of a verse of Az-Zumar, straight from the app's data. */
function arabicOf(ayah: number): string {
  const verse = surah39.find((v) => v.ayah === ayah);
  if (!verse) {
    throw new Error(`39:${ayah} is missing from the data`);
  }
  return verse.arabic;
}

/** 39:71 split where its English is split (scene 3 ends at "its keepers
 *  will say to them,"; scene 4 begins with the keepers' question). */
const SPLIT_71 = "أَلَمۡ";
const AR_71 = arabicOf(71);
const AT_71 = AR_71.indexOf(SPLIT_71);
if (AT_71 === -1) {
  throw new Error("39:71 no longer contains the split word");
}
const AR_71A = AR_71.slice(0, AT_71).trim();
const AR_71B = AR_71.slice(AT_71);
const AR_72 = arabicOf(72);
const AR_73 = arabicOf(73);
/** The word itself, as it stands in 39:71 and 39:73 (without the pause mark). */
const ZUMARAN = "زُمَرًا";

const EN_71A = "Those who disbelieved will be driven to Hell in throngs.";
const EN_71B =
  "Until, when they have reached it, and its gates are opened, its keepers will say to them,";
const EN_71C =
  "“Did not messengers from among you come to you, reciting to you the revelations of your Lord, and warning you of the meeting of this Day of yours?”";
const EN_71D =
  "They will say, “Yes, but the verdict of punishment is justified against the disbelievers.”";
const EN_72 =
  "It will be said, “Enter the gates of Hell, to abide therein eternally.” How wretched is the destination of the arrogant";
const EN_73A =
  "And those who feared their Lord will be led to Paradise in throngs.";
const EN_73B =
  "Until, when they have reached it, and its gates are opened, its keepers will say to them, “Peace be upon you, you have been good, so enter it, to abide therein eternally.”";

// ---- Commentary, from apps/web/public/data/tafsir/39.json ----

const IK_HELL =
  "The gates of Hell: opened quickly, in order to hasten on their punishment.";
const IK_PARADISE =
  "The gates of Paradise: opened for them as a sign of honor… with glad tidings, greetings of peace and praise.";
const IK_EIGHT =
  "It is known from the Sahih Hadiths that Paradise has eight gates.";
const IK_PRAYER =
  "Whoever is among the people of prayer, will be called from the gate of Prayer…";

const NOTE = "Which gate will call me?";

/** Hold the render until the Uthmanic face is ready, so no still or frame
 *  ever shows Arabic in a fallback font. */
function useArabicFont() {
  const [handle] = useState(() => delayRender("UthmanicHafs"));
  useEffect(() => {
    document.fonts
      .load(`48px ${F.arabic}`, ZUMARAN)
      .then(() => continueRender(handle))
      .catch(() => continueRender(handle));
  }, [handle]);
}

// ---- Shared pieces ----

function Arabic({
  t,
  at = 0,
  size = 46,
  children,
}: {
  t: number;
  at?: number;
  size?: number;
  children: string;
}) {
  return (
    <p
      lang="ar"
      dir="rtl"
      style={{
        ...rise(t, at, 20, 16),
        color: "#efe3c4",
        fontFamily: F.arabic,
        fontSize: size,
        lineHeight: 1.65,
        margin: 0,
        textAlign: "center",
        textWrap: "balance",
      }}
    >
      {children}
    </p>
  );
}

/** One sentence of a verse's English, rising in at `at`. */
function English({
  t,
  at,
  children,
}: {
  t: number;
  at: number;
  children: string;
}) {
  return <span style={rise(t, at, 18, 14)}>{children} </span>;
}

/** Where verse text may sit in scenes 3-6: above the gate's apex. */
const VERSE_TOP = 60;
const VERSE_BOTTOM = 1120;

/** The verse block of scenes 3-6: reference, then the Arabic (the main text)
 *  and its English as one block, centred in the space above the gate. */
function VerseBlock({
  t,
  verseKey,
  arabic,
  arSize = 68,
  enSize = 42,
  children,
}: {
  t: number;
  verseKey: string;
  arabic: string;
  arSize?: number;
  enSize?: number;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: VERSE_BOTTOM - VERSE_TOP,
        justifyContent: "center",
        left: 70,
        position: "absolute",
        right: 70,
        top: VERSE_TOP,
      }}
    >
      <div
        style={{
          color: C.nightSoft,
          fontFamily: F.ui,
          fontSize: 32,
          fontWeight: 600,
          marginBottom: 18,
          textAlign: "center",
        }}
      >
        Az-Zumar {verseKey}
      </div>
      <Arabic t={t} size={arSize}>
        {arabic}
      </Arabic>
      <p
        style={{
          color: "rgba(232,234,242,0.8)",
          fontFamily: F.text,
          fontSize: enSize,
          lineHeight: 1.36,
          margin: "32px 0 0",
          textAlign: "center",
          textShadow: "0 3px 24px rgba(5,6,11,0.9)",
          textWrap: "pretty",
        }}
      >
        {children}
      </p>
    </div>
  );
}

function Credit({ children }: { children: ReactNode }) {
  return (
    <>
      <div
        style={{
          background:
            "linear-gradient(180deg, rgba(5,6,11,0) 0%, rgba(5,6,11,0.85) 100%)",
          bottom: 0,
          height: 160,
          left: 0,
          position: "absolute",
          right: 0,
        }}
      />
      <Note top={1846}>
        <span style={{ fontSize: 30 }}>{children}</span>
      </Note>
    </>
  );
}

/** His phone, close: a 980-wide phone whose bottom runs off the frame, the
 *  app scrolled by `scroll` CSS px. Children use app coordinates. */
function ClosePhone({
  t,
  y,
  scroll,
  fromY,
  children,
}: {
  t: number;
  y: number;
  scroll: number;
  /** Glide in from this y (another phone's place) instead of from below. */
  fromY?: number;
  children: ReactNode;
}) {
  const p = prog(t, 0, 24, ease.drawer);
  const push = 1 + prog(t, 0, 200, ease.inOut) * 0.03;
  return (
    <Phone
      x={50}
      y={y}
      width={980}
      style={{
        transform: `translateY(${(1 - p) * (fromY === undefined ? 520 : fromY - y)}px) scale(${push})`,
        transformOrigin: "50% 0",
      }}
    >
      <div
        style={{
          height: 4000,
          left: 0,
          position: "absolute",
          top: -scroll,
          width: 390,
        }}
      >
        {children}
      </div>
    </Phone>
  );
}

/** A soft indigo ring around an app rect (Ring in threeKit, with a delay). */
function Ring({ t, at, rect }: { t: number; at: number; rect: Rect }) {
  const p = prog(t, at, at + 14);
  const pad = 6;
  return (
    <div
      style={{
        border: `3px solid ${C.indigo}`,
        borderRadius: 8,
        height: rect.h + pad * 2,
        left: rect.x - pad,
        opacity: p,
        position: "absolute",
        top: STATUS + rect.y - pad,
        transform: `scale(${1.06 - p * 0.06})`,
        width: rect.w + pad * 2,
      }}
    />
  );
}

/** A card of Ibn Kathir's words over a gate. */
function CommentaryCard({ t, children }: { t: number; children: ReactNode }) {
  return (
    <div
      style={{
        ...rise(t, 10, 20, 30),
        background: "rgba(25,28,40,0.88)",
        border: "2px solid rgba(201,166,107,0.45)",
        borderRadius: 36,
        boxShadow: "0 30px 80px rgba(0,0,0,0.5)",
        color: C.nightInk,
        fontFamily: F.text,
        fontSize: 64,
        left: 80,
        lineHeight: 1.3,
        padding: "64px 60px",
        position: "absolute",
        right: 80,
        textWrap: "pretty",
        top: 520,
      }}
    >
      {children}
    </div>
  );
}

// ---- 1-2: Isha ----

function S1Masjid({ t }: SceneProps) {
  const z = 1 + prog(t, 0, 140, ease.inOut) * 0.05;
  return (
    <AbsoluteFill
      style={{ transform: `scale(${z})`, transformOrigin: "470px 1500px" }}
    >
      <MasjidOutside t={t} night />
    </AbsoluteFill>
  );
}

/** Our man and two others in the row behind the imam, all seen from behind. */
const ROW = [
  { look: LOOKS.earth, x: 190 },
  { look: LOOKS.indigo, x: 540 },
  { look: LOOKS.sage, x: 890 },
];

function S2Isha({ t }: SceneProps) {
  return (
    <AbsoluteFill>
      <MasjidInside t={t} />
      <Character
        look={LOOKS.imam}
        pose="back"
        x={540}
        y={1150}
        scale={0.48}
        t={t}
      />
      {ROW.map((m, i) => (
        <Character
          key={m.x}
          look={m.look}
          pose="back"
          x={m.x}
          y={2010}
          scale={0.86}
          t={t + i * 23}
        />
      ))}
      <Narration t={t} top={420}>
        Isha. The imam recites Surah Az-Zumar.
      </Narration>
    </AbsoluteFill>
  );
}

// ---- 3-6: the verses, over the gates ----

const GATE_X = 540;
const GATE_Y = 1580;
const HORIZON = 1540;
const SHADOW = "#3b3446";
const GLOW_DOTS = "#ead7a4";

function S3Driven({ t }: SceneProps) {
  const open = prog(t, 150, 210, ease.inOut);
  return (
    <AbsoluteFill>
      <GateWorld tone="ember" warmth={0.3 + 0.5 * open} horizon={HORIZON} />
      <DarkGate
        x={GATE_X}
        y={GATE_Y}
        scale={0.58}
        open={open}
        heat={0.35 + 0.5 * open}
      />
      <Procession t={t} x={GATE_X} y={GATE_Y} color={SHADOW} />
      <VerseBlock t={t} verseKey="39:71" arabic={AR_71A}>
        <English t={t} at={14}>
          {EN_71A}
        </English>
        <English t={t} at={90}>
          {EN_71B}
        </English>
      </VerseBlock>
      <Credit>{TRANSLATION_CREDIT}</Credit>
    </AbsoluteFill>
  );
}

function S4Keepers({ t }: SceneProps) {
  return (
    <AbsoluteFill>
      <GateWorld
        tone="ember"
        warmth={0.8 + Math.sin(t / 14) * 0.05}
        horizon={HORIZON}
      />
      <DarkGate
        x={GATE_X}
        y={GATE_Y}
        scale={0.58 + prog(t, 0, 300) * 0.05}
        open={1}
        heat={0.85 + Math.sin(t / 11) * 0.05}
      />
      <Procession t={t + 270} x={GATE_X} y={GATE_Y} color={SHADOW} />
      <VerseBlock t={t} verseKey="39:71" arabic={AR_71B}>
        <English t={t} at={8}>
          {EN_71C}
        </English>
        <English t={t} at={110}>
          {EN_71D}
        </English>
      </VerseBlock>
      <Credit>{TRANSLATION_CREDIT}</Credit>
    </AbsoluteFill>
  );
}

function S5Wretched({ t }: SceneProps) {
  const fade = 1 - prog(t, 30, 190, ease.inOut);
  return (
    <AbsoluteFill>
      <GateWorld tone="ember" warmth={0.8 * fade} horizon={HORIZON} />
      <DarkGate
        x={GATE_X}
        y={GATE_Y}
        scale={0.63}
        open={1}
        heat={0.05 + 0.85 * fade}
      />
      <AbsoluteFill style={{ opacity: fade }}>
        <Procession t={t + 570} x={GATE_X} y={GATE_Y} color={SHADOW} />
      </AbsoluteFill>
      <VerseBlock t={t} verseKey="39:72" arabic={AR_72}>
        <English t={t} at={14}>
          {EN_72}
        </English>
      </VerseBlock>
      <Credit>{TRANSLATION_CREDIT}</Credit>
    </AbsoluteFill>
  );
}

function S6Paradise({ t }: SceneProps) {
  const open = prog(t, 110, 190, ease.inOut);
  return (
    <AbsoluteFill>
      <GateWorld tone="gold" warmth={0.45 + 0.55 * open} horizon={HORIZON} />
      <GoldGate
        x={GATE_X}
        y={GATE_Y}
        scale={0.78 + prog(t, 0, 390) * 0.05}
        open={open}
        light={0.45 + 0.55 * open}
      />
      <Procession
        t={t}
        x={GATE_X}
        y={GATE_Y - 20}
        color={GLOW_DOTS}
        dots
        groups={7}
        per={9}
      />
      <VerseBlock t={t} verseKey="39:73" arabic={AR_73}>
        <English t={t} at={14}>
          {EN_73A}
        </English>
        <English t={t} at={100}>
          {EN_73B}
        </English>
      </VerseBlock>
      <Credit>{TRANSLATION_CREDIT}</Credit>
    </AbsoluteFill>
  );
}

// ---- 7-8: one word stays ----

function S7Later({ t }: SceneProps) {
  const word = prog(t, 40, 90);
  return (
    <AbsoluteFill>
      <Room t={t} lantern={1} />
      <Character
        look={LOOKS.indigo}
        x={600}
        y={1640}
        scale={1.22}
        glow={0}
        tilt={4}
        t={t}
      />
      <div
        lang="ar"
        dir="rtl"
        style={{
          color: "#f3e6c4",
          fontFamily: F.arabic,
          fontSize: 170,
          left: 0,
          opacity: word * 0.9,
          position: "absolute",
          right: 0,
          textAlign: "center",
          textShadow: "0 0 40px rgba(243,214,150,0.6)",
          top: 600 - word * 30,
        }}
      >
        {ZUMARAN}
      </div>
      <Narration t={t} top={250}>
        Later that night, one word stays with him.
      </Narration>
    </AbsoluteFill>
  );
}

function S8Zumaran({ t }: SceneProps) {
  return (
    <AbsoluteFill style={{ background: "#07080f" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 60% 25% at 20% 100%, rgba(122,36,22,0.45) 0%, rgba(122,36,22,0) 100%), radial-gradient(ellipse 60% 25% at 80% 100%, rgba(243,214,150,0.35) 0%, rgba(243,214,150,0) 100%)",
        }}
      />
      <Procession
        t={t}
        x={200}
        y={1520}
        color={SHADOW}
        groups={4}
        per={6}
        size={50}
      />
      <Procession
        t={t + 200}
        x={880}
        y={1520}
        color={GLOW_DOTS}
        groups={4}
        per={8}
        size={50}
        dots
      />
      <div
        lang="ar"
        dir="rtl"
        style={{
          ...rise(t, 4, 24, 20),
          color: "#f3e6c4",
          fontFamily: F.arabic,
          fontSize: 300,
          left: 0,
          lineHeight: 1.6,
          position: "absolute",
          right: 0,
          textAlign: "center",
          textShadow: "0 0 60px rgba(243,214,150,0.35)",
          top: 260,
        }}
      >
        {ZUMARAN}
      </div>
      <div
        style={{
          color: C.nightInk,
          display: "grid",
          fontFamily: F.ui,
          fontSize: 76,
          fontWeight: 600,
          gap: 22,
          left: 80,
          letterSpacing: "-0.02em",
          lineHeight: 1.12,
          position: "absolute",
          right: 80,
          textAlign: "center",
          top: 900,
        }}
      >
        <div
          style={{ ...rise(t, 18, 16), color: "#efe3c4", fontStyle: "italic" }}
        >
          Zumaran.
        </div>
        <div style={rise(t, 42, 16)}>In groups.</div>
        <div style={rise(t, 66, 16)}>To the Fire, and to Paradise.</div>
      </div>
    </AbsoluteFill>
  );
}

// ---- 9-10: MindfulVerse ----

const L = layout;

function S9Open({ t }: SceneProps) {
  return (
    <Stage>
      <Narration t={t} top={170} size={84}>
        What does it mean?
      </Narration>
      <ClosePhone t={t} y={380} scroll={L.verseArabic.y - 60}>
        <Screen src={shot("g-verse")} />
      </ClosePhone>
    </Stage>
  );
}

function S10About({ t }: SceneProps) {
  return (
    <Stage>
      <Narration t={t} top={150} size={70}>
        The surah is named after these verses. Az-Zumar means “The Groups”.
      </Narration>
      <ClosePhone t={t} y={520} fromY={380} scroll={L.about.y - 12}>
        <Screen src={shot("g-about")} />
        <Ring t={t} at={40} rect={L.aboutName} />
      </ClosePhone>
    </Stage>
  );
}

// ---- 11-13: Ibn Kathir ----

function S11HellGates({ t }: SceneProps) {
  return (
    <AbsoluteFill>
      <GateWorld tone="ember" warmth={0.55} horizon={HORIZON} />
      <DarkGate
        x={GATE_X}
        y={GATE_Y}
        scale={0.7}
        open={prog(t, 20, 60, ease.inOut)}
        heat={0.6}
      />
      <CommentaryCard t={t}>{IK_HELL}</CommentaryCard>
      <Credit>{COMMENTARY_CREDIT}</Credit>
    </AbsoluteFill>
  );
}

function S12ParadiseGates({ t }: SceneProps) {
  const open = prog(t, 20, 80, ease.inOut);
  return (
    <AbsoluteFill>
      <GateWorld tone="gold" warmth={0.5 + 0.5 * open} horizon={HORIZON} />
      <GoldGate
        x={GATE_X}
        y={GATE_Y}
        scale={0.9}
        open={open}
        light={0.5 + 0.5 * open}
      />
      <CommentaryCard t={t}>{IK_PARADISE}</CommentaryCard>
      <Credit>{COMMENTARY_CREDIT}</Credit>
    </AbsoluteFill>
  );
}

function S13Eight({ t }: SceneProps) {
  return (
    <AbsoluteFill>
      <GateWorld tone="gold" warmth={0.6} horizon={HORIZON} />
      <EightGates t={t} at={20} y={1560} />
      <div
        style={{
          color: C.nightInk,
          display: "grid",
          fontFamily: F.text,
          fontSize: 60,
          gap: 50,
          left: 80,
          lineHeight: 1.28,
          position: "absolute",
          right: 80,
          textAlign: "center",
          textWrap: "pretty",
          top: 220,
        }}
      >
        <div style={rise(t, 6, 18)}>{IK_EIGHT}</div>
        <div style={{ ...rise(t, 64, 18), color: "#efe3c4" }}>{IK_PRAYER}</div>
      </div>
      <Credit>{COMMENTARY_CREDIT}</Credit>
    </AbsoluteFill>
  );
}

// ---- 14-15: his reflection, and the close ----

function S14Reflect({ t }: SceneProps) {
  const TAP_AT = 28;
  const TYPE_AT = 50;
  return (
    <Stage>
      <ClosePhone t={t} y={150} scroll={L.feelPrompt.y - 46}>
        <Screen src={shot("g-feel")} />
        <Screen
          src={shot("g-feel-on")}
          opacity={prog(t, TAP_AT + 6, TAP_AT + 12)}
        />
        <Touch f={t} at={TAP_AT} rect={L.feelChip} />
        {t >= TYPE_AT ? (
          <TypedField
            rect={L.feelNote}
            text={NOTE}
            t={t}
            from={TYPE_AT + 6}
            perFrame={0.8}
          />
        ) : null}
      </ClosePhone>
    </Stage>
  );
}

function S15End({ t }: SceneProps) {
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 40%, #24306f 0%, ${C.night} 70%)`,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          left: 0,
          position: "absolute",
          right: 0,
          top: 480,
        }}
      >
        <Mark frame={t} size={250} />
      </div>
      <Narration t={t} at={16} top={810} size={96}>
        Don’t just hear it. Sit with it.
      </Narration>
      <div
        style={{
          ...rise(t, 40, 16),
          color: C.nightIndigo,
          fontFamily: F.ui,
          fontSize: 64,
          fontWeight: 600,
          left: 0,
          position: "absolute",
          right: 0,
          textAlign: "center",
          top: 1080,
        }}
      >
        {SITE}
      </div>
    </AbsoluteFill>
  );
}

const SCENES: Scene[] = [
  S1Masjid,
  S2Isha,
  S3Driven,
  S4Keepers,
  S5Wretched,
  S6Paradise,
  S7Later,
  S8Zumaran,
  S9Open,
  S10About,
  S11HellGates,
  S12ParadiseGates,
  S13Eight,
  S14Reflect,
  S15End,
];

// ---- Sound: night crickets only (public/audio/CREDITS.md) ----

const CRICKETS = staticFile("audio/night-crickets-mixkit-1783.mp3");
const SECOND = GROUPS_FPS;
const STARTS = startsOf(GROUPS_LENGTHS);
const OUTSIDE = 0.35;
const HALL = 0.15;
const VERSES = 0.03;
const HOME = 0.3;
const CLOSE = 0.35;
/** Frame and level pairs: outside, the hall, near silence under the verses
 *  (scenes 3-6), home (7-14), the close; eased between each pair. */
const LEVELS: [number, number][] = [
  [0, 0],
  [SECOND, OUTSIDE],
  [STARTS[1] - SECOND / 2, OUTSIDE],
  [STARTS[1] + SECOND / 2, HALL],
  [STARTS[2], HALL],
  [STARTS[2] + SECOND, VERSES],
  [STARTS[6], VERSES],
  [STARTS[6] + SECOND, HOME],
  [STARTS[14] - SECOND / 2, HOME],
  [STARTS[14] + SECOND / 2, CLOSE],
  [GROUPS_DURATION - SECOND * 1.5, CLOSE],
  [GROUPS_DURATION, 0],
];

export function cricketsVolume(f: number) {
  return interpolate(
    f,
    LEVELS.map(([at]) => at),
    LEVELS.map(([, v]) => v),
    {
      easing: ease.inOut,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );
}

export function InGroups() {
  useArabicFont();
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Fonts />
      <Audio src={CRICKETS} volume={cricketsVolume} />
      <SceneStack scenes={SCENES} lengths={GROUPS_LENGTHS} credit={false} />
    </AbsoluteFill>
  );
}
