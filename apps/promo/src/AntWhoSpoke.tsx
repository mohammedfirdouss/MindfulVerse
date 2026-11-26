// "The ant who spoke": a 9:16, 66-second piece on An-Naml 27:17-19, episode
// 3 of the verse-detail series after The weakest house. A valley of ants at
// dusk, seen from the ground: they carry seeds through grass like a forest;
// an army gathers on the horizon as distant ranks, dust and banners of
// light, with birds in formation overhead; one ant turns to the others and
// they hurry into their nests; the army halts and the valley falls still.
// Ten scenes:
//   1-2  the grass, and the ants with their seeds
//   3-6  27:17, 27:18, the hurry in, 27:19
//   7    Ibn Kathir on the prayer of 27:19
//   8-10 the smallest voice, her door, and the close
// Sulayman, upon him be peace, is never shown in any form: the army has no
// one at its head. The ant who spoke has no face and says nothing of her
// own; she is marked only by a soft light, and her words are the verse's.
// Verse text comes from apps/web/public/data/quran/27.json and the
// commentary from apps/web/public/data/tafsir/27.json, both verbatim. No
// recitation: the only sound is the night crickets, near silent under the
// verses.
import type { ReactNode } from "react";
import { AbsoluteFill, Audio, useCurrentFrame } from "remotion";

import surah27 from "../../web/public/data/quran/27.json";
import tafsir27 from "../../web/public/data/tafsir/27.json";
import { Flock } from "./ants/Army";
import { Valley } from "./ants/Valley";
import { ANT_DURATION, ANT_LENGTHS, AT } from "./ants/world";
import { C } from "./brand";
import { Fonts, ease, prog } from "./kit";
import {
  COMMENTARY_CREDIT,
  CRICKETS,
  CommentaryCard,
  Credit,
  EndCard,
  English,
  TRANSLATION_CREDIT,
  VerseBlock,
  levelCurve,
  quoteFrom,
  sentencesOf,
  useArabicFont,
  verseOf,
} from "./series/cards";
import { Narration } from "./SitWith";
import { SceneStack } from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const ANTS_FPS = 30;
export { ANT_DURATION as ANTS_DURATION } from "./ants/world";

// ---- Text, verbatim from the app's data ----

/** A verse's English in its own sentences, each with the frame it rises
 *  on; fails loudly if the data no longer splits as timed. */
function timed(ayah: number, at: readonly number[]) {
  const verse = verseOf(surah27, ayah, "27");
  const en = sentencesOf(verse.translation);
  if (en.length !== at.length) {
    throw new Error(`27:${ayah} now has ${en.length} sentences; retime it`);
  }
  return { arabic: verse.arabic, en: en.map((s, i) => ({ at: at[i], s })) };
}

const V17 = timed(17, [44]);
const V18 = timed(18, [56, 104]);
const V19 = timed(19, [64, 230]);
const IK_THANKS = quoteFrom(
  tafsir27,
  "15",
  "inspire me to give thanks for the blessings that You have bestowed upon me by teaching me to understand what the birds and animals say"
);

// ---- Text over the valley ----

/** A scene's text: in after its scene starts, out before it ends, so two
 *  scenes' words never share the screen. */
function Over({
  t,
  len,
  children,
}: {
  t: number;
  len: number;
  children: ReactNode;
}) {
  const opacity = prog(t, 0, 10) * (1 - prog(t, len - 16, len - 4, ease.inOut));
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

function Verse({
  t,
  len,
  ayah,
  verse,
  top,
  bottom,
  arAt,
  arSize,
  enSize,
}: {
  t: number;
  len: number;
  ayah: number;
  verse: ReturnType<typeof timed>;
  top: number;
  bottom: number;
  arAt: number;
  arSize?: number;
  enSize?: number;
}) {
  return (
    <Over t={t} len={len}>
      <VerseBlock
        t={t}
        reference={<>An-Naml 27:{ayah}</>}
        arabic={verse.arabic}
        top={top}
        bottom={bottom}
        arAt={arAt}
        arSize={arSize}
        enSize={enSize}
      >
        {verse.en.map(({ at, s }) => (
          <English key={s} t={t} at={at}>
            {s}
          </English>
        ))}
      </VerseBlock>
    </Over>
  );
}

/** A scene with no words: the valley alone. */
const nothing = () => <AbsoluteFill />;

function S2Ants({ t }: SceneProps) {
  return (
    <Over t={t} len={ANT_LENGTHS[1]}>
      <Narration t={t} at={30} top={330}>
        A valley of ants.
      </Narration>
    </Over>
  );
}

function S3Army({ t }: SceneProps) {
  return (
    <Verse
      t={t}
      len={ANT_LENGTHS[2]}
      ayah={17}
      verse={V17}
      top={60}
      bottom={1060}
      arAt={20}
    />
  );
}

function S4Speaks({ t }: SceneProps) {
  return (
    <Verse
      t={t}
      len={ANT_LENGTHS[3]}
      ayah={18}
      verse={V18}
      top={50}
      bottom={1000}
      arAt={30}
    />
  );
}

function S6Halt({ t }: SceneProps) {
  return (
    <Verse
      t={t}
      len={ANT_LENGTHS[5]}
      ayah={19}
      verse={V19}
      top={40}
      bottom={1290}
      arAt={20}
      arSize={62}
      enSize={39}
    />
  );
}

/** Birds cross the top of the frame above Ibn Kathir's words. */
function S7Commentary({ t }: SceneProps) {
  const len = ANT_LENGTHS[6];
  const f = useCurrentFrame();
  return (
    <Over t={t} len={len}>
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{ left: 0, position: "absolute", top: 0 }}
      >
        <Flock
          x={1200 - 1500 * prog(t, 0, len, ease.inOut)}
          y={230}
          size={1.3}
          dir={-1}
          f={f}
          color="#ecd29a"
          count={9}
          opacity={0.8}
        />
      </svg>
      <CommentaryCard t={t} top={440}>
        …{IK_THANKS}…
      </CommentaryCard>
    </Over>
  );
}

function S8Smallest({ t }: SceneProps) {
  return (
    <Over t={t} len={ANT_LENGTHS[7]}>
      <Narration t={t} at={24} top={470} size={76}>
        He heard the smallest voice, and answered with thanks.
      </Narration>
    </Over>
  );
}

function S9Door({ t }: SceneProps) {
  return (
    <Over t={t} len={ANT_LENGTHS[8]}>
      <Narration t={t} at={40} top={560} size={80}>
        What blessing have I not thanked Him for?
      </Narration>
    </Over>
  );
}

function S10End({ t }: SceneProps) {
  return <EndCard t={t} />;
}

const SCENES: Scene[] = [
  nothing,
  S2Ants,
  S3Army,
  S4Speaks,
  nothing,
  S6Halt,
  S7Commentary,
  S8Smallest,
  S9Door,
  S10End,
];

// ---- Credits, held steady across the scenes they cover ----

/** The translation shows from 27:17 to the end of 27:19 (the hurry in
 *  between is part of the same passage); then the commentary. */
function Credits({ f }: { f: number }) {
  const verses =
    prog(f, AT[2] + 4, AT[2] + 20) * (1 - prog(f, AT[6] - 14, AT[6] - 2));
  const commentary =
    prog(f, AT[6] + 2, AT[6] + 16) * (1 - prog(f, AT[7] - 16, AT[7] - 4));
  return (
    <>
      {verses > 0 ? (
        <AbsoluteFill style={{ opacity: verses }}>
          <Credit>{TRANSLATION_CREDIT}</Credit>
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

// ---- Sound: night crickets only (public/audio/CREDITS.md) ----

const SECOND = ANTS_FPS;
const SOFT = 0.3;
const UNDER_VERSE = 0.03;
/** Frame and level pairs: soft, near silence under the verses (scenes 3 to
 *  6), soft again, then out at the end. */
export const antsVolume = levelCurve([
  [0, 0],
  [SECOND, SOFT],
  [AT[2] - SECOND / 2, SOFT],
  [AT[2] + SECOND / 2, UNDER_VERSE],
  [AT[6] - SECOND / 2, UNDER_VERSE],
  [AT[6] + SECOND / 2, SOFT],
  [ANT_DURATION - SECOND * 1.5, SOFT],
  [ANT_DURATION, 0],
]);

export function AntWhoSpoke() {
  const f = useCurrentFrame();
  useArabicFont(V19.arabic + V18.arabic + V17.arabic);
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Fonts />
      <Audio src={CRICKETS} volume={antsVolume} />
      {f < AT[9] + 20 ? <Valley f={f} /> : null}
      <Credits f={f} />
      <SceneStack scenes={SCENES} lengths={ANT_LENGTHS} credit={false} />
    </AbsoluteFill>
  );
}
