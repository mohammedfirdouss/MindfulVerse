// "In groups": a 9:16, 166-second story on Az-Zumar 39:71-73. A man hears the
// imam recite at Isha; the verses play out as abstract gates (shadow, then
// gold light) with far-off groups walking towards them; later that night one
// word, zumaran, stays with him, and MindfulVerse shows him what it means.
// Sixteen scenes:
//   1-2   the masjid at night, Isha behind a faceless imam
//   3-7   39:71 (three cards), 39:72 and 39:73 in Arabic and English, over
//         the two gates, recited in full by Mishary Rashid Alafasy
//   8-9   the evening room, and the word زُمَرًا
//   10-11 MindfulVerse on 39:71, and About this surah
//   12-14 Ibn Kathir on the gates, and the eight gates
//   15-16 his reflection, and the close
// Verse text and Arabic come from apps/web/public/data/quran/39.json, the
// commentary from apps/web/public/data/tafsir/39.json; both verbatim. App
// screens are real captures with test data (scripts/capture-groups.mjs).
// Sound: the three verses recited back to back, each card held from its
// recording's start to just after his last word, and night crickets that
// fall silent under him.
import type { ReactNode } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";

import surah39 from "../../web/public/data/quran/39.json";
import layout from "../public/screens/groups/layout.json";
import { C, F } from "./brand";
import { Fonts, Phone, STATUS, Screen, Touch, ease, prog, rise } from "./kit";
import type { Rect } from "./kit";
import {
  COMMENTARY_CREDIT,
  CRICKETS,
  CommentaryCard,
  Credit,
  EndCard,
  English,
  RECITATION_CREDIT,
  RECITE_LEAD,
  RECITE_VOLUME,
  TRANSLATION_CREDIT,
  VerseBlock as SeriesVerseBlock,
  backToBack,
  levelCurve,
  recitation,
  recited,
  startOf,
  useArabicFont,
  verseOf,
} from "./series/cards";
import type { Recite } from "./series/cards";
import { Narration, Stage } from "./SitWith";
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

const shot = (name: string) => staticFile(`screens/groups/${name}.png`);

// ---- Verse text, exactly as in apps/web/public/data/quran/39.json ----

/** `text` cut where each marker begins (or, for a marker ending in its last
 *  character, just after it), failing loudly if a marker is gone or the
 *  pieces no longer join back into the whole. */
function cutAt(text: string, starts: readonly string[]): string[] {
  const at = starts.map((marker) => {
    const i = text.indexOf(marker);
    if (i === -1) {
      throw new Error(`The verse no longer contains: ${marker}`);
    }
    return i;
  });
  const pieces = [0, ...at].map((from, i) =>
    text.slice(from, at[i] ?? text.length).trim()
  );
  if (pieces.join(" ") !== text) {
    throw new Error("Splitting the verse changed its text");
  }
  return pieces;
}

const V71 = verseOf(surah39, 71, "39");
const V72 = verseOf(surah39, 72, "39");
const V73 = verseOf(surah39, 73, "39");
/** 39:71 in three cards, cut at its waqf marks (after زُمَرًاۖ and after
 *  هَٰذَاۚ), the English at the matching points. */
const [AR_71A, AR_71B, AR_71C] = cutAt(V71.arabic, ["حَتَّىٰٓ", "قَالُواْ"]);
if (!AR_71A.endsWith("زُمَرًاۖ") || !AR_71B.endsWith("هَٰذَاۚ")) {
  throw new Error("39:71 no longer splits at its waqf marks");
}
const [EN_71A, EN_71B, EN_71C] = cutAt(V71.translation, [
  "Until, when",
  "They will say,",
]);
const AR_72 = V72.arabic;
const EN_72 = V72.translation;
const AR_73 = V73.arabic;
const EN_73 = V73.translation;
/** The word itself, as it stands in 39:71 and 39:73 (without the pause mark). */
const ZUMARAN = "زُمَرًا";

// ---- The recitation (public/audio/recitation, see CREDITS.md) ----

/** The three verses' word timings (series/alafasy-segments.json), checked
 *  word for word against the app's Arabic. Frames are into each recording. */
const R71 = recited(39, 71, V71.arabic);
const R72 = recited(39, 72, V72.arabic);
const R73 = recited(39, 73, V73.arabic);
const RECITED = [R71, R72, R73] as const;
/** Frames from his first recording's start to each recording's start: back
 *  to back, each after the one before has held its card. */
const CLIP_AT = backToBack(RECITED);
/** Where 39:71's cards B and C begin, in its recording: on the first word
 *  of each, as the timings give it. */
const FIRST_B = AR_71A.split(" ").length;
const FIRST_C = FIRST_B + AR_71B.split(" ").length;
const SWITCH_71 = [R71.starts[FIRST_B], R71.starts[FIRST_C]] as const;
/** Scenes 3-7: 39:71 A (with a lead-in before his recording), B and C,
 *  then 39:72 and 39:73, each card held to just after his last word. */
const CARD_LENGTHS = [
  RECITE_LEAD + SWITCH_71[0],
  SWITCH_71[1] - SWITCH_71[0],
  R71.hold - SWITCH_71[1],
  R72.hold,
  R73.hold,
];
/** The word highlight on each card: card frame t is recording frame t - at. */
const RECITE_71A: Recite = { at: RECITE_LEAD, verse: R71 };
const RECITE_71B: Recite = { at: -SWITCH_71[0], first: FIRST_B, verse: R71 };
const RECITE_71C: Recite = { at: -SWITCH_71[1], first: FIRST_C, verse: R71 };
const RECITE_72: Recite = { at: 0, verse: R72 };
const RECITE_73: Recite = { at: 0, verse: R73 };

/** Scene lengths in frames, scenes 1 to 16 (4,988 frames, 166 s); scenes 3-7
 *  follow the recitation. */
export const GROUPS_LENGTHS = [
  120,
  180,
  ...CARD_LENGTHS,
  150,
  180,
  150,
  210,
  210,
  270,
  210,
  180,
  150,
];
export const GROUPS_DURATION = totalOf(GROUPS_LENGTHS);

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

/** Where verse text may sit in scenes 3-6: above the gate's apex. */
const VERSE_TOP = 60;
const VERSE_BOTTOM = 1120;

/** The verse block of scenes 3-7, centred in the space above the gate,
 *  the word he is reciting lit. */
function VerseBlock({
  t,
  verseKey,
  arabic,
  recite,
  children,
}: {
  t: number;
  verseKey: string;
  arabic: string;
  recite: Recite;
  children: ReactNode;
}) {
  return (
    <SeriesVerseBlock
      t={t}
      reference={<>Az-Zumar {verseKey}</>}
      arabic={arabic}
      top={VERSE_TOP}
      bottom={VERSE_BOTTOM}
      recite={recite}
    >
      {children}
    </SeriesVerseBlock>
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

// ---- 3-7: the verses, over the gates, as he recites ----

const GATE_X = 540;
const GATE_Y = 1580;
const HORIZON = 1540;
const SHADOW = "#3b3446";
const GLOW_DOTS = "#ead7a4";
/** Where each verse card starts in its scene list (scenes 3-7). */
const CARD_STARTS = startsOf(CARD_LENGTHS);

/** The credits under every verse card: the reciter over the translation. */
function VerseCredits() {
  return <Credit above={RECITATION_CREDIT}>{TRANSLATION_CREDIT}</Credit>;
}

/** 39:71, card A: driven in throngs towards the closed gate. */
function S3Driven({ t }: SceneProps) {
  return (
    <AbsoluteFill>
      <GateWorld tone="ember" warmth={0.3} horizon={HORIZON} />
      <DarkGate x={GATE_X} y={GATE_Y} scale={0.58} open={0} heat={0.35} />
      <Procession t={t} x={GATE_X} y={GATE_Y} color={SHADOW} />
      <VerseBlock t={t} verseKey="39:71" arabic={AR_71A} recite={RECITE_71A}>
        <English t={t}>{EN_71A}</English>
      </VerseBlock>
      <VerseCredits />
    </AbsoluteFill>
  );
}

/** The dark gate opens as he recites «فُتِحَتۡ أَبۡوَٰبُهَا» (its gates are
 *  opened) in 39:71, in card B's frames. */
const DARK_OPENS = [
  startOf(R71, "فُتِحَتۡ") - SWITCH_71[0],
  startOf(R71, "وَقَالَ") - SWITCH_71[0],
] as const;

/** 39:71, card B: the gate opens as he reaches it, and the keepers ask. */
function S4Keepers({ t }: SceneProps) {
  const open = prog(t, DARK_OPENS[0], DARK_OPENS[1], ease.inOut);
  const length = CARD_LENGTHS[1];
  return (
    <AbsoluteFill>
      <GateWorld
        tone="ember"
        warmth={0.3 + open * (0.5 + Math.sin(t / 14) * 0.05)}
        horizon={HORIZON}
      />
      <DarkGate
        x={GATE_X}
        y={GATE_Y}
        scale={0.58 + prog(t, 0, length) * 0.03}
        open={open}
        heat={0.35 + open * (0.5 + Math.sin(t / 11) * 0.05)}
      />
      <Procession t={t + CARD_STARTS[1]} x={GATE_X} y={GATE_Y} color={SHADOW} />
      <VerseBlock t={t} verseKey="39:71" arabic={AR_71B} recite={RECITE_71B}>
        <English t={t}>{EN_71B}</English>
      </VerseBlock>
      <VerseCredits />
    </AbsoluteFill>
  );
}

/** 39:71, card C: their answer, at the open gate. */
function S5Verdict({ t }: SceneProps) {
  const length = CARD_LENGTHS[2];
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
        scale={0.61 + prog(t, 0, length) * 0.02}
        open={1}
        heat={0.85 + Math.sin(t / 11) * 0.05}
      />
      <Procession t={t + CARD_STARTS[2]} x={GATE_X} y={GATE_Y} color={SHADOW} />
      <VerseBlock t={t} verseKey="39:71" arabic={AR_71C} recite={RECITE_71C}>
        <English t={t}>{EN_71C}</English>
      </VerseBlock>
      <VerseCredits />
    </AbsoluteFill>
  );
}

function S6Wretched({ t }: SceneProps) {
  const fade = 1 - prog(t, 40, CARD_LENGTHS[3] - 40, ease.inOut);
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
        <Procession
          t={t + CARD_STARTS[3]}
          x={GATE_X}
          y={GATE_Y}
          color={SHADOW}
        />
      </AbsoluteFill>
      <VerseBlock t={t} verseKey="39:72" arabic={AR_72} recite={RECITE_72}>
        <English t={t}>{EN_72}</English>
      </VerseBlock>
      <VerseCredits />
    </AbsoluteFill>
  );
}

/** The gold gate opens as he recites «وَفُتِحَتۡ أَبۡوَٰبُهَا» (and its
 *  gates are opened) in 39:73; its card starts with the recording. */
const GOLD_OPENS = [startOf(R73, "وَفُتِحَتۡ"), startOf(R73, "وَقَالَ")] as const;

function S7Paradise({ t }: SceneProps) {
  const open = prog(t, GOLD_OPENS[0], GOLD_OPENS[1], ease.inOut);
  return (
    <AbsoluteFill>
      <GateWorld tone="gold" warmth={0.45 + 0.55 * open} horizon={HORIZON} />
      <GoldGate
        x={GATE_X}
        y={GATE_Y}
        scale={0.78 + prog(t, 0, CARD_LENGTHS[4]) * 0.05}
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
      <VerseBlock t={t} verseKey="39:73" arabic={AR_73} recite={RECITE_73}>
        <English t={t}>{EN_73}</English>
      </VerseBlock>
      <VerseCredits />
    </AbsoluteFill>
  );
}

// ---- 8-9: one word stays ----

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

// ---- 10-11: MindfulVerse ----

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

// ---- 12-14: Ibn Kathir ----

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

// ---- 15-16: his reflection, and the close ----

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
  return <EndCard t={t} />;
}

const SCENES: Scene[] = [
  S1Masjid,
  S2Isha,
  S3Driven,
  S4Keepers,
  S5Verdict,
  S6Wretched,
  S7Paradise,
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

// ---- Sound: the recitation, and night crickets (public/audio/CREDITS.md) ----

const SECOND = GROUPS_FPS;
const STARTS = startsOf(GROUPS_LENGTHS);
/** His first recording starts half a second into scene 3; each recording
 *  starts on the frame its card does. */
const RECITE_AT = STARTS[2] + RECITE_LEAD;
/** His last word ends. */
const RECITE_END = RECITE_AT + CLIP_AT[2] + R73.end;
const OUTSIDE = 0.35;
const HALL = 0.15;
const HOME = 0.3;
const CLOSE = 0.35;
/** Frame and level pairs: outside, the hall, silent by his first word and
 *  until his last (scenes 3-7), home (8-15), the close; eased between each
 *  pair. */
const LEVELS: [number, number][] = [
  [0, 0],
  [SECOND, OUTSIDE],
  [STARTS[1] - SECOND / 2, OUTSIDE],
  [STARTS[1] + SECOND / 2, HALL],
  [RECITE_AT - SECOND, HALL],
  [RECITE_AT, 0],
  [RECITE_END, 0],
  [RECITE_END + SECOND, HOME],
  [STARTS[15] - SECOND / 2, HOME],
  [STARTS[15] + SECOND / 2, CLOSE],
  [GROUPS_DURATION - SECOND * 1.5, CLOSE],
  [GROUPS_DURATION, 0],
];

export const cricketsVolume = levelCurve(LEVELS);

export function InGroups() {
  useArabicFont(ZUMARAN);
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Fonts />
      <Audio src={CRICKETS} volume={cricketsVolume} />
      {RECITED.map((verse, i) => (
        <Sequence
          key={verse.key}
          from={RECITE_AT + CLIP_AT[i]}
          durationInFrames={verse.hold}
          name={verse.key}
        >
          <Audio src={recitation(39, 71 + i)} volume={RECITE_VOLUME} />
        </Sequence>
      ))}
      <SceneStack scenes={SCENES} lengths={GROUPS_LENGTHS} credit={false} />
    </AbsoluteFill>
  );
}
