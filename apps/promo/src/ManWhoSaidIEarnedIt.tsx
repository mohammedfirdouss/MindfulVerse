// "The man who said, I earned it": a 9:16 piece on Al-Qasas 28:76, 79, 81
// and 83, the story of Qarun, in the verse-detail series after Two gardens.
// Night over a city and the door of his treasure-house, hung with rows of
// heavy keys; men strain to lift one of his chests; he rides out at midday
// at the head of a long parade while the crowd lean in; the ground splits
// under his house and he goes down with it; morning on an empty plot, the
// crowd turning away; then wide open land and small eight-pointed stars.
// Seven scenes:
//   1    the title over the city
//   2-4  28:76, 28:79, 28:81
//   5    the empty plot (no words)
//   6    28:83
//   7    the close
// No one has a face, and Musa, upon him be peace, is named only in the
// verse and never shown. Verse text comes from
// apps/web/public/data/quran/28.json, verbatim. Mohamed Siddiq al-Minshawi
// recites each verse in full under its card, with the word he is on lit
// where his word timings match the app's Arabic (qarun/world.ts); the night
// crickets fall silent under him.
import type { ReactNode } from "react";
import { AbsoluteFill, Audio, Sequence, useCurrentFrame } from "remotion";

import surah28 from "../../web/public/data/quran/28.json";
import { C, F } from "./brand";
import { Fonts, Mark, ease, prog, rise } from "./kit";
import { Parade } from "./qarun/Parade";
import { Plain } from "./qarun/Plain";
import { Sinking } from "./qarun/Sinking";
import { Treasury } from "./qarun/Treasury";
import {
  AT,
  AYAHS,
  CARD,
  HOLD,
  QARUN_DURATION,
  QARUN_LENGTHS,
  RECITED,
  recitingFrom,
  shownIn,
} from "./qarun/world";
import type { Ayah } from "./qarun/world";
import {
  CRICKETS,
  Credit,
  English,
  SITE,
  TRANSLATION_CREDIT,
  VerseBlock,
  levelCurve,
  recitation,
  useArabicFont,
  verseOf,
} from "./series/cards";
import { Narration } from "./SitWith";
import { OV, SceneStack } from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const QARUN_FPS = 30;
export { QARUN_DURATION } from "./qarun/world";

const RECITATION_CREDIT = "Recitation: Mohamed Siddiq al-Minshawi";

// ---- Text, verbatim from the app's data ----

const VERSES = Object.fromEntries(
  AYAHS.map((ayah) => [ayah, verseOf(surah28, ayah, "28")])
) as Record<Ayah, ReturnType<typeof verseOf>>;

// ---- Text over the sets ----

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
  const fadeIn = recited ? prog(t, -OV, 0) : prog(t, 0, 10);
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

/** A verse card over its set, with the word highlight wherever his word
 *  timings for it are in. */
function verseScene(
  ayah: Ayah,
  bottom: number,
  sizes: { ar?: number; en?: number } = {}
): Scene {
  const verse = VERSES[ayah];
  const timed = RECITED[ayah];
  const { lead, scene } = CARD[ayah];
  const recite = timed === undefined ? undefined : { at: lead, verse: timed };
  return function VerseScene({ t }: SceneProps) {
    return (
      <Over t={t} len={QARUN_LENGTHS[scene]} recited>
        <Scrim bottom={bottom} />
        <VerseBlock
          t={t}
          reference={<>Al-Qasas 28:{ayah}</>}
          arabic={verse.arabic}
          top={60}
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

function S1Title({ t }: SceneProps) {
  return (
    <Over t={t} len={QARUN_LENGTHS[0]}>
      <Narration t={t} at={10} top={300} size={92}>
        The man who said, I earned it
      </Narration>
    </Over>
  );
}

const S2Keys = verseScene(76, 1150, { ar: 60, en: 38 });
const S3Parade = verseScene(79, 1000);
const S4Sinks = verseScene(81, 920);
const S6Plain = verseScene(83, 1000);

/** A scene with no words: the set alone. */
const nothing = () => <AbsoluteFill />;

function S7End({ t }: SceneProps) {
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
          top: 520,
        }}
      >
        <Mark frame={t} size={250} />
      </div>
      <Narration t={t} at={16} top={850} size={88}>
        Read it in MindfulVerse
      </Narration>
      <div
        style={{
          ...rise(t, 34, 16),
          color: C.nightIndigo,
          fontFamily: F.ui,
          fontSize: 60,
          fontWeight: 600,
          left: 0,
          position: "absolute",
          right: 0,
          textAlign: "center",
          top: 1010,
        }}
      >
        {SITE}
      </div>
    </AbsoluteFill>
  );
}

const SCENES: Scene[] = [
  S1Title,
  S2Keys,
  S3Parade,
  S4Sinks,
  nothing,
  S6Plain,
  S7End,
];

// ---- The sets, each crossfading over the cuts at its ends ----

function Sets({ f }: { f: number }) {
  const sets = [
    { Set: Treasury, from: 0, to: 1 },
    { Set: Parade, from: 2, to: 2 },
    { Set: Sinking, from: 3, to: 4 },
    { Set: Plain, from: 5, to: 5 },
  ];
  return (
    <>
      {sets.map(({ Set, from, to }) => {
        const opacity = shownIn(f, from, to);
        return opacity > 0 ? (
          <AbsoluteFill key={from} style={{ opacity }}>
            <Set f={f} />
          </AbsoluteFill>
        ) : null;
      })}
    </>
  );
}

// ---- Credits, held steady across the scenes they cover ----

/** The translation, with the reciter over it, from 28:76 to the end of
 *  28:81 and again under 28:83. */
function Credits({ f }: { f: number }) {
  const span = (a: number, b: number) =>
    prog(f, a + 4, a + 20) * (1 - prog(f, b - 14, b - 2));
  const verses = Math.max(span(AT[1], AT[4]), span(AT[5], AT[6]));
  return verses > 0 ? (
    <AbsoluteFill style={{ opacity: verses }}>
      <Credit above={RECITATION_CREDIT}>{TRANSLATION_CREDIT}</Credit>
    </AbsoluteFill>
  ) : null;
}

// ---- Sound: the recitation, and night crickets (public/audio/CREDITS.md) ----

const SECOND = QARUN_FPS;
/** His recordings are about 5 dB louder than the series' others. */
const MINSHAWI_VOLUME = 0.56;
const FIRST_AT = recitingFrom(76);
const FIRST_END = recitingFrom(81) + HOLD[81];
const LAST_AT = recitingFrom(83);
const LAST_END = LAST_AT + HOLD[83];
const SOFT = 0.3;
/** Frame and level pairs: soft, silent from his first word to the end of
 *  28:81, soft over the empty plot, silent under 28:83, soft again, then
 *  out at the end. */
export const qarunVolume = levelCurve([
  [0, 0],
  [SECOND, SOFT],
  [FIRST_AT - SECOND / 2, SOFT],
  [FIRST_AT, 0],
  [FIRST_END - SECOND / 2, 0],
  [FIRST_END + SECOND / 2, SOFT],
  [LAST_AT - SECOND / 2, SOFT],
  [LAST_AT, 0],
  [LAST_END, 0],
  [LAST_END + SECOND / 2, SOFT],
  [QARUN_DURATION - SECOND, SOFT],
  [QARUN_DURATION, 0],
]);

export function ManWhoSaidIEarnedIt() {
  const f = useCurrentFrame();
  useArabicFont(AYAHS.map((ayah) => VERSES[ayah].arabic).join(" "));
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Fonts />
      <Audio src={CRICKETS} volume={qarunVolume} />
      {AYAHS.map((ayah) => (
        <Sequence
          key={ayah}
          from={recitingFrom(ayah)}
          durationInFrames={HOLD[ayah]}
          name={`28:${ayah}`}
        >
          <Audio
            src={recitation(28, ayah, "minshawi")}
            volume={MINSHAWI_VOLUME}
          />
        </Sequence>
      ))}
      {f < AT[6] + 20 ? <Sets f={f} /> : null}
      <Credits f={f} />
      <SceneStack scenes={SCENES} lengths={QARUN_LENGTHS} credit={false} />
    </AbsoluteFill>
  );
}
