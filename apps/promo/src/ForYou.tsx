// "For you": a 9:16 piece on Surah An-Nahl. One word, لَكُمْ ("for you"),
// keeps returning through the surah's list of gifts: rain, night and day,
// milk, hearing and sight. Then the bee, guided to make its homes in the
// mountains (16:68), why bees choose cliffs, Ibn Kathir on how it comes
// straight back home, its honey (16:69), the mountains given to us too
// (16:81), and 16:18: you could never count Allah's favours.
// No people are shown anywhere. Verse text and Ibn Kathir's words come from
// the app's data, verbatim; a part of a verse is an exact piece of it, with
// "…" where words are left out. Mohamed Siddiq al-Minshawi recites 16:68
// and 16:18 in full under their cards, with the word he is on lit.
import type { ReactNode } from "react";
import { AbsoluteFill, Audio, Sequence, useCurrentFrame } from "remotion";

import surah16 from "../../web/public/data/quran/16.json";
import tafsir16 from "../../web/public/data/tafsir/16.json";
import { Honey } from "./bee/Honey";
import { Journey } from "./bee/Journey";
import { C, F } from "./brand";
import { Fonts, Mark, ease, prog, rise } from "./kit";
import { Cattle, DayNight, Range, Rain, Senses, Sky } from "./nahl/sets";
import {
  AT,
  FOR_YOU_DURATION,
  HOLD,
  LENGTHS,
  RECITED,
  SCENE,
  beeFrame,
  recitingFrom,
  shownIn,
} from "./nahl/world";
import {
  COMMENTARY_CREDIT,
  CRICKETS,
  Credit,
  English,
  RECITE_LEAD,
  RECITING_GOLD,
  SITE,
  TRANSLATION_CREDIT,
  VerseBlock,
  levelCurve,
  quoteFrom,
  recitation,
  useArabicFont,
  verseOf,
} from "./series/cards";
import { Narration } from "./SitWith";
import { OV, SceneStack } from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const FOR_YOU_FPS = 30;
export { FOR_YOU_DURATION } from "./nahl/world";

const RECITATION_CREDIT = "Recitation: Mohamed Siddiq al-Minshawi";
const SCIENCE_CREDIT =
  "Source: Woyke and others (2012), Journal of Apicultural Research";
const LAKUM = "لَكُمۡ";

// ---- Text, verbatim from the app's data ----

const verse = (ayah: number) => verseOf(surah16, ayah, "16");

/** An exact piece of a verse's translation, or a loud failure. */
function pieceOf(ayah: number, piece: string): string {
  if (!verse(ayah).translation.includes(piece)) {
    throw new Error(`16:${ayah} no longer contains: ${piece}`);
  }
  return piece;
}

const STRAIGHT_BACK = quoteFrom(
  tafsir16,
  "68",
  "it comes straight back to its home"
);

// ---- Text over the sets ----

/** A scene's text: in after its scene starts, out before it ends. A
 *  recited card comes in with the cut, so it is up as he starts. */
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

/** Night from the top of the frame to just past the words, fading out with
 *  no edge, so nothing bright sits behind them. */
function Scrim({ bottom }: { bottom: number }) {
  return (
    <div
      style={{
        background: `linear-gradient(180deg, rgba(8,10,28,0.9) 0%, rgba(8,10,28,0.84) ${bottom - 140}px, rgba(8,10,28,0) ${bottom + 220}px)`,
        height: bottom + 220,
        left: 0,
        position: "absolute",
        right: 0,
        top: 0,
      }}
    />
  );
}

/** "for you" picked out in gold inside a piece of a verse. */
function Gold({ text, mark }: { text: string; mark: string }) {
  const at = text.indexOf(mark);
  if (at === -1) {
    return text;
  }
  return (
    <>
      {text.slice(0, at)}
      <span style={{ color: RECITING_GOLD }}>{mark}</span>
      {text.slice(at + mark.length)}
    </>
  );
}

/** A gift: the reference, لَكُمْ stamped in gold, and the piece of the
 *  verse, with "for you" (or "you") picked out. */
function giftScene(
  scene: number,
  ayah: number,
  parts: readonly string[],
  mark: string,
  bottom = 900,
  stamp = true
): Scene {
  const text = parts.map((p) => pieceOf(ayah, p)).join("… ");
  return function GiftScene({ t }: SceneProps) {
    return (
      <Over t={t} len={LENGTHS[scene]}>
        <Scrim bottom={bottom} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            height: bottom - 80,
            justifyContent: "center",
            left: 80,
            position: "absolute",
            right: 80,
            top: 80,
          }}
        >
          <div
            style={{
              color: C.nightSoft,
              fontFamily: F.ui,
              fontSize: 32,
              fontWeight: 600,
              textAlign: "center",
            }}
          >
            An-Nahl 16:{ayah}
          </div>
          {stamp ? (
            <div
              lang="ar"
              dir="rtl"
              style={{
                ...rise(t, 6, 18, 20),
                color: RECITING_GOLD,
                fontFamily: F.arabic,
                fontSize: 120,
                lineHeight: 1.5,
                textAlign: "center",
                textShadow: "0 0 40px rgba(201,166,107,0.45)",
              }}
            >
              {LAKUM}
            </div>
          ) : null}
          <p
            style={{
              ...rise(t, 16, 18, 16),
              color: "rgba(232,234,242,0.9)",
              fontFamily: F.text,
              fontSize: 48,
              lineHeight: 1.36,
              margin: "10px 0 0",
              textAlign: "center",
              textShadow: "0 3px 24px rgba(5,6,11,0.9)",
              textWrap: "pretty",
            }}
          >
            <Gold text={text} mark={mark} />
          </p>
        </div>
      </Over>
    );
  };
}

function S1Word({ t }: SceneProps) {
  return (
    <Over t={t} len={LENGTHS[SCENE.word]}>
      <div
        lang="ar"
        dir="rtl"
        style={{
          color: RECITING_GOLD,
          fontFamily: F.arabic,
          fontSize: 300,
          left: 0,
          opacity: prog(t, 0, 40, ease.out),
          position: "absolute",
          right: 0,
          textAlign: "center",
          textShadow: `0 0 ${40 + 30 * prog(t, 0, 90)}px rgba(201,166,107,0.6)`,
          top: 560,
        }}
      >
        {LAKUM}
      </div>
      <Narration t={t} at={40} top={1180} size={76}>
        One word keeps returning in Surah An-Nahl
      </Narration>
    </Over>
  );
}

function S2Title({ t }: SceneProps) {
  return (
    <Over t={t} len={LENGTHS[SCENE.title]}>
      <Narration t={t} at={6} top={620} size={110}>
        An-Nahl, the bee
      </Narration>
      <Narration t={t} at={30} top={820} size={52}>
        128 ayat, revealed in Makkah
      </Narration>
      <Narration t={t} at={54} top={920} size={52}>
        Also called the surah of blessings
      </Narration>
    </Over>
  );
}

const S3Rain = giftScene(
  SCENE.rain,
  10,
  [
    "It is He Who sends down for you from the sky water. From it is drink, and with it grows vegetation for grazing",
  ],
  "for you"
);
const S4Night = giftScene(
  SCENE.night,
  12,
  [
    "And He regulated for you the night and the day; and the sun, and the moon, and the stars are disposed by His command.",
  ],
  "for you"
);
const S5Cattle = giftScene(
  SCENE.cattle,
  66,
  [
    "And there is a lesson for you in cattle: We give you a drink from their bellies, from between waste and blood, pure milk, refreshing to the drinkers",
  ],
  "for you",
  1000
);
const S6Senses = giftScene(
  SCENE.senses,
  78,
  [
    "God brought you out of your mothers’ wombs, not knowing anything; and He gave you the hearing, and the eyesight, and the brains; that you may give thanks",
  ],
  "gave you",
  1000
);

function S7Turn({ t }: SceneProps) {
  return (
    <Over t={t} len={LENGTHS[SCENE.turn]}>
      <Narration t={t} at={4} top={320} size={84}>
        And even the bee is given a home
      </Narration>
    </Over>
  );
}

/** A recited verse card over its set, with the word highlight. */
function recitedScene(
  scene: number,
  ayah: 18 | 68,
  bottom: number,
  sizes: { ar?: number; en?: number } = {}
): Scene {
  const v = verse(ayah);
  const recite = { at: RECITE_LEAD, verse: RECITED[ayah] };
  return function RecitedScene({ t }: SceneProps) {
    return (
      <Over t={t} len={LENGTHS[scene]} recited>
        <Scrim bottom={bottom} />
        <VerseBlock
          t={t}
          reference={<>An-Nahl 16:{ayah}</>}
          arabic={v.arabic}
          top={60}
          bottom={bottom}
          recite={recite}
          arSize={sizes.ar}
          enSize={sizes.en}
        >
          <English t={t}>{v.translation}</English>
        </VerseBlock>
      </Over>
    );
  };
}

const S8Homes = recitedScene(SCENE.homes, 68, 860);

function S9Cliff({ t }: SceneProps) {
  return (
    <Over t={t} len={LENGTHS[SCENE.cliff]}>
      <Scrim bottom={760} />
      <Narration t={t} at={4} top={180} size={92}>
        Why the mountains?
      </Narration>
      <Narration t={t} at={30} top={400} size={54}>
        Sheer rock keeps bears and other climbing animals away.
      </Narration>
      <Narration t={t} at={70} top={570} size={54}>
        Overhangs shelter the comb from rain and snow.
      </Narration>
    </Over>
  );
}

function S10Back({ t }: SceneProps) {
  return (
    <Over t={t} len={LENGTHS[SCENE.back]}>
      <Scrim bottom={700} />
      <Narration t={t} at={4} top={200} size={46}>
        Ibn Kathir, on how far it flies
      </Narration>
      <div
        style={{
          ...rise(t, 18, 18, 20),
          color: C.nightInk,
          fontFamily: F.text,
          fontSize: 76,
          left: 90,
          lineHeight: 1.25,
          position: "absolute",
          right: 90,
          textAlign: "center",
          textShadow: "0 4px 30px rgba(10,12,30,0.65)",
          textWrap: "balance",
          top: 330,
        }}
      >
        “…{STRAIGHT_BACK}”
      </div>
    </Over>
  );
}

const S11Honey = giftScene(
  SCENE.honey,
  69,
  [
    "From their bellies emerges a fluid of diverse colors, containing healing for the people.",
  ],
  "healing",
  820,
  false
);

function S11HoneyCard(props: SceneProps) {
  return <S11Honey {...props} />;
}

const S12Mountains = giftScene(
  SCENE.mountains,
  81,
  [
    "And God has made for you shade out of what He has created, and has given you resorts in the mountains",
    "Thus He completes His blessings upon you, so that you may submit",
  ],
  "resorts in the mountains",
  1000
);

const S13Count = recitedScene(SCENE.count, 18, 1000);

function S14Close({ t }: SceneProps) {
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
          top: 500,
        }}
      >
        <Mark frame={t} size={250} />
      </div>
      <Narration t={t} at={16} top={830} size={84}>
        Go deeper into An‑Nahl on MindfulVerse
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
          top: 1100,
        }}
      >
        {SITE}
      </div>
    </AbsoluteFill>
  );
}

const SCENES: Scene[] = [
  S1Word,
  S2Title,
  S3Rain,
  S4Night,
  S5Cattle,
  S6Senses,
  S7Turn,
  S8Homes,
  S9Cliff,
  S10Back,
  S11HoneyCard,
  S12Mountains,
  S13Count,
  S14Close,
];

// ---- The sets, each crossfading over the cuts at its ends ----

/** 16:18: the word, many times over, each one settling into a star. */
function Counted({ t }: { t: number }) {
  return (
    <>
      {Array.from({ length: 18 }, (_, i) => {
        const at = 30 + i * 14;
        const x = 120 + 840 * ((i * 0.618034) % 1);
        const y = 1120 + 620 * ((i * 0.414214 + 0.2) % 1);
        const settle = prog(t, at + 40, at + 90, ease.inOut);
        return (
          <div
            key={i}
            lang="ar"
            dir="rtl"
            style={{
              color: RECITING_GOLD,
              fontFamily: F.arabic,
              fontSize: 64,
              left: x - 80,
              opacity: prog(t, at, at + 20) * (1 - 0.7 * settle),
              position: "absolute",
              textAlign: "center",
              textShadow: "0 0 24px rgba(201,166,107,0.6)",
              top: y - 40 - 40 * settle,
              transform: `scale(${1 - 0.8 * settle})`,
              width: 160,
            }}
          >
            {LAKUM}
          </div>
        );
      })}
    </>
  );
}

function Sets({ f }: { f: number }) {
  const local = (scene: number) => f - AT[scene];
  const sets: { from: number; to: number; node: ReactNode }[] = [
    { node: <Sky t={f} />, from: SCENE.word, to: SCENE.title },
    {
      node: <Rain t={local(SCENE.rain)} />,
      from: SCENE.rain,
      to: SCENE.rain,
    },
    {
      node: <DayNight t={local(SCENE.night)} />,
      from: SCENE.night,
      to: SCENE.night,
    },
    {
      node: <Cattle t={local(SCENE.cattle)} />,
      from: SCENE.cattle,
      to: SCENE.cattle,
    },
    {
      node: <Senses t={local(SCENE.senses)} />,
      from: SCENE.senses,
      to: SCENE.senses,
    },
    {
      node: <Journey f={beeFrame.journey(f)} />,
      from: SCENE.turn,
      to: SCENE.homes,
    },
    {
      node: (
        <AbsoluteFill
          style={{
            transform: `scale(${1.5 + 0.1 * prog(f, AT[SCENE.cliff], AT[SCENE.back])})`,
            transformOrigin: "540px 1290px",
          }}
        >
          <Journey f={beeFrame.cliff(f)} />
        </AbsoluteFill>
      ),
      from: SCENE.cliff,
      to: SCENE.cliff,
    },
    {
      node: <Honey f={beeFrame.orchard(f)} />,
      from: SCENE.back,
      to: SCENE.back,
    },
    {
      node: <Honey f={beeFrame.comb(f)} />,
      from: SCENE.honey,
      to: SCENE.honey,
    },
    {
      node: <Range t={local(SCENE.mountains)} />,
      from: SCENE.mountains,
      to: SCENE.mountains,
    },
    {
      node: (
        <>
          <Sky t={f} seed={40} />
          <Counted t={local(SCENE.count)} />
        </>
      ),
      from: SCENE.count,
      to: SCENE.count,
    },
  ];
  return (
    <>
      {sets.map(({ node, from, to }) => {
        const opacity = shownIn(f, from, to);
        return opacity > 0 ? (
          <AbsoluteFill key={from} style={{ opacity }}>
            {node}
          </AbsoluteFill>
        ) : null;
      })}
    </>
  );
}

// ---- Credits ----

/** The source line under each part: the translation under the verses (with
 *  the reciter over it while he recites), the study under the cliff, Ibn
 *  Kathir under his words. */
function Credits({ f }: { f: number }) {
  const lines: { from: number; to: number; text: string; above?: string }[] = [
    { from: SCENE.rain, text: TRANSLATION_CREDIT, to: SCENE.senses },
    {
      above: RECITATION_CREDIT,
      from: SCENE.homes,
      text: TRANSLATION_CREDIT,
      to: SCENE.homes,
    },
    { from: SCENE.cliff, text: SCIENCE_CREDIT, to: SCENE.cliff },
    { from: SCENE.back, text: COMMENTARY_CREDIT, to: SCENE.back },
    { from: SCENE.honey, text: TRANSLATION_CREDIT, to: SCENE.mountains },
    {
      above: RECITATION_CREDIT,
      from: SCENE.count,
      text: TRANSLATION_CREDIT,
      to: SCENE.count,
    },
  ];
  return (
    <>
      {lines.map(({ from, to, text, above }) => {
        const shown =
          prog(f, AT[from] + 4, AT[from] + 20) *
          (1 - prog(f, AT[to + 1] - 14, AT[to + 1] - 2));
        return shown > 0 ? (
          <AbsoluteFill key={from} style={{ opacity: shown }}>
            <Credit above={above}>{text}</Credit>
          </AbsoluteFill>
        ) : null;
      })}
    </>
  );
}

// ---- Sound: the recitation (public/audio/CREDITS.md) ----

/** His recordings are about 5 dB louder than the series' others. */
const MINSHAWI_VOLUME = 0.56;

/** Night crickets, soft, under everything but his recitation: silent by
 *  his first word of each verse and back a second after his last. */
const SECOND = 30;
const SOFT = 0.3;
const RECITE_68 = recitingFrom(68);
const RECITE_18 = recitingFrom(18);
const cricketsVolume = levelCurve([
  [0, 0],
  [SECOND, SOFT],
  [RECITE_68 - SECOND, SOFT],
  [RECITE_68, 0],
  [RECITE_68 + RECITED[68].end, 0],
  [RECITE_68 + RECITED[68].end + SECOND, SOFT],
  [RECITE_18 - SECOND, SOFT],
  [RECITE_18, 0],
  [RECITE_18 + RECITED[18].end, 0],
  [RECITE_18 + RECITED[18].end + SECOND, SOFT],
  [FOR_YOU_DURATION - SECOND * 1.5, SOFT],
  [FOR_YOU_DURATION, 0],
]);

export function ForYou() {
  const f = useCurrentFrame();
  useArabicFont(`${verse(68).arabic} ${verse(18).arabic} ${LAKUM}`);
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Fonts />
      <Audio src={CRICKETS} volume={cricketsVolume} />
      {([68, 18] as const).map((ayah) => (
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
      {f < AT[SCENE.close] + 20 ? <Sets f={f} /> : null}
      <Credits f={f} />
      <SceneStack scenes={SCENES} lengths={LENGTHS} credit={false} />
    </AbsoluteFill>
  );
}
