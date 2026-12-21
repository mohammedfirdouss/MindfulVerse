// "The bee": a 9:16 piece on An-Nahl 16:68 and 69, in the verse-detail
// series after The man who said, I earned it. Dawn over mountains and one
// bee in the first light; she flies past a hive in a rock face, one in a
// tree and one under the eaves of a house; then through fruit blossom along
// softly glowing paths, and on to honeycomb full of honey in golds and
// ambers; one drop falls, and its ripple becomes small eight-pointed stars.
// Five scenes:
//   1    the title at dawn
//   2-3  16:68, 16:69
//   4    the drop (no words)
//   5    the close
// No people are shown anywhere. Verse text comes from
// apps/web/public/data/quran/16.json, verbatim. Mohamed Siddiq al-Minshawi
// recites each verse in full under its card, with the word he is on lit
// (bee/world.ts).
import type { ReactNode } from "react";
import { AbsoluteFill, Audio, Sequence, useCurrentFrame } from "remotion";

import surah16 from "../../web/public/data/quran/16.json";
import { Honey } from "./bee/Honey";
import { Journey } from "./bee/Journey";
import {
  AT,
  AYAHS,
  BEE_LENGTHS,
  CARD,
  HOLD,
  RECITED,
  recitingFrom,
  shownIn,
} from "./bee/world";
import type { Ayah } from "./bee/world";
import { C } from "./brand";
import { Fonts, ease, prog } from "./kit";
import {
  Credit,
  English,
  ReadItCard,
  TRANSLATION_CREDIT,
  VerseBlock,
  recitation,
  useArabicFont,
  verseOf,
} from "./series/cards";
import { Narration } from "./SitWith";
import { OV, SceneStack } from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const BEE_FPS = 30;
export { BEE_DURATION } from "./bee/world";

const RECITATION_CREDIT = "Recitation: Mohamed Siddiq al-Minshawi";

// ---- Text, verbatim from the app's data ----

const VERSES = Object.fromEntries(
  AYAHS.map((ayah) => [ayah, verseOf(surah16, ayah, "16")])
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

/** A verse card over its set, with the word highlight. */
function verseScene(
  ayah: Ayah,
  bottom: number,
  sizes: { ar?: number; en?: number } = {}
): Scene {
  const verse = VERSES[ayah];
  const { lead, scene } = CARD[ayah];
  const recite = { at: lead, verse: RECITED[ayah] };
  return function VerseScene({ t }: SceneProps) {
    return (
      <Over t={t} len={BEE_LENGTHS[scene]} recited>
        <Scrim bottom={bottom} />
        <VerseBlock
          t={t}
          reference={<>An-Nahl 16:{ayah}</>}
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
    <Over t={t} len={BEE_LENGTHS[0]}>
      <Narration t={t} at={10} top={300} size={110}>
        The bee
      </Narration>
    </Over>
  );
}

const S2Homes = verseScene(68, 860);
const S3Honey = verseScene(69, 1060, { ar: 58, en: 36 });

/** A scene with no words: the set alone. */
const nothing = () => <AbsoluteFill />;

const SCENES: Scene[] = [S1Title, S2Homes, S3Honey, nothing, ReadItCard];

// ---- The sets, each crossfading over the cuts at its ends ----

function Sets({ f }: { f: number }) {
  const sets = [
    { Set: Journey, from: 0, to: 1 },
    { Set: Honey, from: 2, to: 3 },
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

// ---- Credits, held steady across the verse scenes ----

/** The translation, with the reciter over it, from 16:68 to the end of
 *  16:69. */
function Credits({ f }: { f: number }) {
  const shown =
    prog(f, AT[1] + 4, AT[1] + 20) * (1 - prog(f, AT[3] - 14, AT[3] - 2));
  return shown > 0 ? (
    <AbsoluteFill style={{ opacity: shown }}>
      <Credit above={RECITATION_CREDIT}>{TRANSLATION_CREDIT}</Credit>
    </AbsoluteFill>
  ) : null;
}

// ---- Sound: the recitation (public/audio/CREDITS.md) ----

/** His recordings are about 5 dB louder than the series' others. */
const MINSHAWI_VOLUME = 0.56;

export function TheBee() {
  const f = useCurrentFrame();
  useArabicFont(AYAHS.map((ayah) => VERSES[ayah].arabic).join(" "));
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Fonts />
      {AYAHS.map((ayah) => (
        <Sequence
          key={ayah}
          from={recitingFrom(ayah)}
          durationInFrames={HOLD[ayah]}
          name={`16:${ayah}`}
        >
          <Audio
            src={recitation(16, ayah, "minshawi")}
            volume={MINSHAWI_VOLUME}
          />
        </Sequence>
      ))}
      {f < AT[4] + 20 ? <Sets f={f} /> : null}
      <Credits f={f} />
      <SceneStack scenes={SCENES} lengths={BEE_LENGTHS} credit={false} />
    </AbsoluteFill>
  );
}
