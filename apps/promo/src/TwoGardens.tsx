// "Two gardens": a 9:16 piece on Al-Kahf 18:32-42, episode 5 of the
// verse-detail series after The ant who spoke. Two gardens of vines at dusk,
// ringed with palms, with crops and a river between them; their owner walks
// the path with his friend and boasts, steps up to his vines sure they will
// never perish, and is answered; overnight the gardens are ruined, and he
// wrings his hands. Then today: our man at home, delighted by good news,
// says what the friend said he should have.
// Eleven scenes:
//   1-5  the gardens; 18:32, 18:34, 18:35, 18:39
//   6    Ibn Kathir on 18:39
//   7-8  the ruin; 18:42
//   9-11 at home, what he says, and the close
// The two men have no faces (sitwith/Character), and the owner wears the
// same look throughout. Verse text comes from apps/web/public/data/quran/18.json
// and the commentary from apps/web/public/data/tafsir/18.json, both
// verbatim. Mishary Rashid Alafasy recites each verse in full under its card
// with the word he is on lit; the night crickets fall silent under him.
import type { ReactNode } from "react";
import { AbsoluteFill, Audio, Sequence, useCurrentFrame } from "remotion";

import surah18 from "../../web/public/data/quran/18.json";
import tafsir18 from "../../web/public/data/tafsir/18.json";
import { C } from "./brand";
import { Garden } from "./gardens/Garden";
import {
  AT,
  CLIP_AT,
  GARDEN_DURATION,
  GARDEN_LENGTHS,
  R32,
  R34,
  R35,
  R39,
  R42,
} from "./gardens/world";
import { Fonts, ease, prog } from "./kit";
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
  VerseBlock,
  levelCurve,
  quoteFrom,
  recitation,
  useArabicFont,
  verseOf,
} from "./series/cards";
import type { Recite, Recited } from "./series/cards";
import { Narration } from "./SitWith";
import { Character, LOOKS } from "./sitwith/Character";
import { Room } from "./sitwith/Room";
import { SceneStack } from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const GARDENS_FPS = 30;
export { GARDEN_DURATION as GARDENS_DURATION } from "./gardens/world";

// ---- Text, verbatim from the app's data ----

const V32 = verseOf(surah18, 32, "18");
const V34 = verseOf(surah18, 34, "18");
const V35 = verseOf(surah18, 35, "18");
const V39 = verseOf(surah18, 39, "18");
const V42 = verseOf(surah18, 42, "18");
const IK_SALAF = quoteFrom(
  tafsir18,
  "37",
  `One of the Salaf said, "Whoever is delighted with something in his circumstances or his wealth or his children, let him say, 'That which Allah wills! There is no power but with Allah!'"`
);

// ---- Text over the gardens ----

/** A scene's text: in after its scene starts, out before it ends, so two
 *  scenes' words never share the screen. A recited card comes in with the
 *  cut itself instead, so it is up as his recording starts. */
function Over({
  t,
  len,
  recited = false,
  children,
}: {
  t: number;
  len: number;
  recited?: boolean;
  children: ReactNode;
}) {
  const fadeIn = recited ? prog(t, -8, 0) : prog(t, 0, 10);
  const opacity = fadeIn * (1 - prog(t, len - 16, len - 4, ease.inOut));
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

/** Night from the top of the frame to just past a card's English, fading
 *  out with no edge, so nothing bright sits behind the words. */
function Scrim({ bottom }: { bottom: number }) {
  return (
    <div
      style={{
        background: `linear-gradient(180deg, rgba(8,10,28,0.92) 0%, rgba(8,10,28,0.86) ${bottom - 140}px, rgba(8,10,28,0) ${bottom + 220}px)`,
        height: bottom + 220,
        left: 0,
        position: "absolute",
        right: 0,
        top: 0,
      }}
    />
  );
}

/** A recited verse card over the gardens; `at` is the card frame his
 *  recording starts on. */
function verseScene(
  scene: number,
  verse: { ayah: number; arabic: string; translation: string },
  recited: Recited,
  at: number,
  bottom: number,
  sizes: { ar?: number; en?: number } = {}
): Scene {
  const recite: Recite = { at, verse: recited };
  return function VerseScene({ t }: SceneProps) {
    return (
      <Over t={t} len={GARDEN_LENGTHS[scene]} recited>
        <Scrim bottom={bottom} />
        <VerseBlock
          t={t}
          reference={<>Al-Kahf 18:{verse.ayah}</>}
          arabic={verse.arabic}
          top={50}
          bottom={bottom}
          recite={recite}
          arSize={sizes.ar}
          enSize={sizes.en}
        >
          <English t={t}>{verse.translation}</English>
        </VerseBlock>
      </Over>
    );
  };
}

/** A scene with no words: the gardens alone. */
const nothing = () => <AbsoluteFill />;

const S2Gardens = verseScene(1, V32, R32, RECITE_LEAD, 1080);
const S3Walk = verseScene(2, V34, R34, 0, 1080);
const S4Enters = verseScene(3, V35, R35, 0, 1040);
const S5Answer = verseScene(4, V39, R39, 0, 1100, { ar: 62, en: 39 });
const S8Wringing = verseScene(7, V42, R42, RECITE_LEAD, 1100, {
  ar: 62,
  en: 39,
});

function S6Commentary({ t }: SceneProps) {
  return (
    <Over t={t} len={GARDEN_LENGTHS[5]}>
      <AbsoluteFill style={{ background: "rgba(5,6,11,0.45)" }} />
      <CommentaryCard t={t} top={380}>
        {IK_SALAF}
      </CommentaryCard>
    </Over>
  );
}

// ---- 9-10: today ----

/** Good news, lighting up his phone: a soft card with a gold mark and two
 *  lines, no words and no app's branding. */
function GoodNews({ t }: { t: number }) {
  const p = prog(t, 30, 52, ease.out);
  return (
    <div
      style={{
        alignItems: "center",
        background: "rgba(232,234,242,0.94)",
        borderRadius: 28,
        boxShadow: "0 20px 60px rgba(223,230,255,0.35)",
        display: "flex",
        gap: 22,
        height: 112,
        left: 330,
        opacity: p,
        padding: "0 30px",
        position: "absolute",
        top: 700 - 40 * p,
        transform: `scale(${0.9 + 0.1 * p})`,
        width: 420,
      }}
    >
      <div
        style={{
          alignItems: "center",
          background: "#c9a66b",
          borderRadius: 26,
          display: "flex",
          height: 52,
          justifyContent: "center",
          width: 52,
        }}
      >
        <svg width={28} height={28} viewBox="0 0 28 28">
          <path
            d="M6 14.5 L12 20 L22 8"
            fill="none"
            stroke="#fff"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={4}
          />
        </svg>
      </div>
      <div style={{ display: "grid", flex: 1, gap: 14 }}>
        <div
          style={{
            background: C.inkSoft,
            borderRadius: 6,
            height: 12,
            width: "80%",
          }}
        />
        <div
          style={{
            background: C.line,
            borderRadius: 6,
            height: 12,
            width: "55%",
          }}
        />
      </div>
    </div>
  );
}

function S9Delight({ t }: SceneProps) {
  const lift = prog(t, 40, 70, ease.inOut);
  return (
    <AbsoluteFill>
      <Room t={t} lantern={1} />
      <Character
        look={LOOKS.indigo}
        x={540}
        y={1640}
        scale={1.22}
        glow={0.6 + 0.4 * lift}
        tilt={10 - 6 * lift}
        t={t}
      />
      <GoodNews t={t} />
      <Over t={t} len={GARDEN_LENGTHS[8]}>
        <Narration t={t} at={20} top={110}>
          When something you love delights you…
        </Narration>
      </Over>
    </AbsoluteFill>
  );
}

function S10Says({ t }: SceneProps) {
  const lower = prog(t, 0, 40, ease.inOut);
  const warm = prog(t, 10, 70, ease.inOut);
  return (
    <AbsoluteFill>
      <Room t={t + GARDEN_LENGTHS[8]} lantern={1 + 0.3 * warm} />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 60% 40% at 50% 62%, rgba(243,214,150,0.28) 0%, rgba(243,214,150,0) 100%)",
          opacity: warm,
        }}
      />
      <Character
        look={LOOKS.indigo}
        x={540}
        y={1640}
        scale={1.22}
        glow={1 - 0.7 * lower}
        tilt={4 - 8 * lower}
        t={t + GARDEN_LENGTHS[8]}
      />
      <Over t={t} len={GARDEN_LENGTHS[9]}>
        <Narration t={t} at={14} top={100} size={84}>
          Mā shā’ Allāh.
          <br />
          Lā quwwata illā billāh.
        </Narration>
      </Over>
    </AbsoluteFill>
  );
}

function S11End({ t }: SceneProps) {
  return <EndCard t={t} />;
}

const SCENES: Scene[] = [
  nothing,
  S2Gardens,
  S3Walk,
  S4Enters,
  S5Answer,
  S6Commentary,
  nothing,
  S8Wringing,
  S9Delight,
  S10Says,
  S11End,
];

// ---- Credits, held steady across the scenes they cover ----

/** The translation, with the reciter over it, from 18:32 to the end of
 *  18:39 and again under 18:42; the commentary under Ibn Kathir. */
function Credits({ f }: { f: number }) {
  const span = (a: number, b: number) =>
    prog(f, a + 4, a + 20) * (1 - prog(f, b - 14, b - 2));
  const verses = Math.max(span(AT[1], AT[5]), span(AT[7], AT[8]));
  const commentary = span(AT[5], AT[6]);
  return (
    <>
      {verses > 0 ? (
        <AbsoluteFill style={{ opacity: verses }}>
          <Credit above={RECITATION_CREDIT}>{TRANSLATION_CREDIT}</Credit>
        </AbsoluteFill>
      ) : null}
      {commentary > 0 ? (
        <AbsoluteFill style={{ opacity: commentary }}>
          <Credit>{COMMENTARY_CREDIT}</Credit>
        </AbsoluteFill>
      ) : null}
    </>
  );
}

// ---- Sound: the recitation, and night crickets (public/audio/CREDITS.md) ----

const SECOND = GARDENS_FPS;
/** Each recording starts on the frame its card's recitation point does:
 *  18:32 to 18:39 back to back from half a second into scene 2, 18:42
 *  half a second into scene 8. */
const FIRST_AT = AT[1] + RECITE_LEAD;
const LAST_AT = AT[7] + RECITE_LEAD;
export const CLIPS = [
  { ayah: 32, from: FIRST_AT + CLIP_AT[0], verse: R32 },
  { ayah: 34, from: FIRST_AT + CLIP_AT[1], verse: R34 },
  { ayah: 35, from: FIRST_AT + CLIP_AT[2], verse: R35 },
  { ayah: 39, from: FIRST_AT + CLIP_AT[3], verse: R39 },
  { ayah: 42, from: LAST_AT, verse: R42 },
] as const;
const FIRST_END = CLIPS[3].from + R39.end;
const LAST_END = LAST_AT + R42.end;
const SOFT = 0.3;
/** Frame and level pairs: soft, silent by his first word and until the end
 *  of 18:39, soft under the commentary and the ruin, silent again under
 *  18:42, soft again, then out at the end. */
export const gardensVolume = levelCurve([
  [0, 0],
  [SECOND, SOFT],
  [FIRST_AT - SECOND, SOFT],
  [FIRST_AT, 0],
  [FIRST_END, 0],
  [FIRST_END + SECOND, SOFT],
  [LAST_AT - SECOND, SOFT],
  [LAST_AT, 0],
  [LAST_END, 0],
  [LAST_END + SECOND, SOFT],
  [GARDEN_DURATION - SECOND * 1.5, SOFT],
  [GARDEN_DURATION, 0],
]);

export function TwoGardens() {
  const f = useCurrentFrame();
  useArabicFont(V32.arabic + V34.arabic + V35.arabic + V39.arabic + V42.arabic);
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Fonts />
      <Audio src={CRICKETS} volume={gardensVolume} />
      {CLIPS.map(({ ayah, from, verse }) => (
        <Sequence
          key={verse.key}
          from={from}
          durationInFrames={verse.hold}
          name={verse.key}
        >
          <Audio src={recitation(18, ayah)} volume={RECITE_VOLUME} />
        </Sequence>
      ))}
      {f < AT[8] + 20 ? <Garden f={f} /> : null}
      <Credits f={f} />
      <SceneStack scenes={SCENES} lengths={GARDEN_LENGTHS} credit={false} />
    </AbsoluteFill>
  );
}
