// Still marketing cards (photos, not video): three "Feeling ___?" verse
// cards from Check-in's own pairings, a Khatm plan card for Ramadan, and a
// "Why it was revealed" teaser. Every verse, translation and introduction
// line is read from the app's data files at build time, never typed here.
import { AbsoluteFill } from "remotion";

import { introSections } from "../../../packages/core/surahIntro";
import { arabicSurahName } from "../../../packages/core/surahNames";
import emotions from "../../web/public/data/emotions.json";
import yusufInfo from "../../web/public/data/info/12.json";
import surah2 from "../../web/public/data/quran/2.json";
import surah94 from "../../web/public/data/quran/94.json";
import surahs from "../../web/public/data/surahs.json";
import { bandTile, C, clothTile, F } from "./brand";
import { Fonts, TRANSLATION_CREDIT } from "./kit";

export type CardId =
  | "feeling-anxious"
  | "feeling-grateful"
  | "feeling-lonely"
  | "khatm"
  | "why-yusuf";

export interface CardProps {
  card: CardId;
  [key: string]: unknown;
}

const SITE = "mindfulverse.app";
const INTRO_CREDIT_SHORT =
  "Introduction from Tafhim al-Qur'an by Sayyid Abul A'la Maududi.";

interface Ayah {
  verseKey: string;
  ayah: number;
  arabic: string;
  translation: string;
}

const SURAH_TEXT: Record<number, Ayah[]> = { 2: surah2, 94: surah94 };

function verse(key: string): Ayah {
  const [s, a] = key.split(":").map(Number);
  const found = SURAH_TEXT[s]?.find((v) => v.ayah === a);
  if (!found) {
    throw new Error(`Verse ${key} is not loaded for the cards`);
  }
  return found;
}

const surahName = (n: number): string =>
  surahs.find((s) => s.number === n)?.name ?? `Surah ${n}`;

/** The emotion's verses as Check-in pairs them: the first one, or the first
 *  two when they are consecutive verses of one surah (94:5 and 94:6). */
function feelingVerses(id: string): Ayah[] {
  const keys = emotions.find((e) => e.id === id)?.verseKeys ?? [];
  const [first, second] = keys;
  const [s1, a1] = first.split(":").map(Number);
  const [s2, a2] = (second ?? "").split(":").map(Number);
  return s1 === s2 && a2 === a1 + 1
    ? [verse(first), verse(second)]
    : [verse(first)];
}

function reference(ayahs: Ayah[]): string {
  const [s] = ayahs[0].verseKey.split(":").map(Number);
  const range =
    ayahs.length > 1
      ? `${s}:${ayahs[0].ayah} to ${ayahs.at(-1)?.ayah}`
      : ayahs[0].verseKey;
  return `${surahName(s)} ${range}`;
}

/** The first sentence of Yusuf's "Why it was revealed" section, verbatim. */
function whyFirstSentence(): string {
  const why = introSections(yusufInfo.text).find((s) => s.kind === "why");
  const para = why?.paragraphs[0] ?? "";
  const end = para.search(/\.\s+[A-Z]/u);
  return end === -1 ? para : para.slice(0, end + 1);
}

// Layout

function Band({ top }: { top: number }) {
  return (
    <div
      style={{
        backgroundImage: bandTile(C.indigo, C.cotton, 40),
        backgroundRepeat: "repeat-x",
        height: 40,
        left: 0,
        position: "absolute",
        right: 0,
        top,
      }}
    />
  );
}

function Footer({
  lead,
  dark = false,
  credit,
}: {
  lead: string;
  dark?: boolean;
  credit?: string;
}) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div
        style={{
          color: dark ? C.cotton : C.indigoDeep,
          fontFamily: F.ui,
          fontSize: 44,
          fontWeight: 600,
          letterSpacing: "-0.01em",
        }}
      >
        {lead}
      </div>
      <div
        style={{
          color: dark ? C.nightIndigo : C.indigo,
          fontFamily: F.ui,
          fontSize: 40,
          fontWeight: 500,
        }}
      >
        {SITE}
      </div>
      {credit && (
        <div
          style={{
            color: dark ? C.nightSoft : C.inkFaint,
            fontFamily: "OutfitText, sans-serif",
            fontSize: 24,
            marginTop: 10,
          }}
        >
          {credit}
        </div>
      )}
    </div>
  );
}

/** Generous margins; on 9:16 the top and bottom stay clear of Status UI. */
function Frame({
  story,
  dark = false,
  children,
}: {
  story: boolean;
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: dark ? C.indigoDeep : C.cotton,
        backgroundImage: dark ? clothTile(C.cotton, 0.06, 120) : undefined,
      }}
    >
      <Fonts />
      <Band top={0} />
      <div
        style={{
          bottom: story ? 300 : 110,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          left: 90,
          position: "absolute",
          right: 90,
          top: story ? 260 : 130,
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
}

function FeelingCard({ id, story }: { id: string; story: boolean }) {
  const ayahs = feelingVerses(id);
  const label = emotions.find((e) => e.id === id)?.label ?? id;
  const twin = ayahs.length > 1;
  return (
    <Frame story={story}>
      <div
        style={{
          color: C.indigoDeep,
          fontFamily: F.ui,
          fontSize: story ? 104 : 92,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          lineHeight: 1.05,
        }}
      >
        {`Feeling ${label.toLowerCase()}?`}
      </div>
      <div style={{ display: "grid", gap: story ? 36 : 26 }}>
        <div
          dir="rtl"
          lang="ar"
          style={{
            color: C.ink,
            fontFamily: F.arabic,
            fontSize: twin ? (story ? 92 : 80) : story ? 76 : 64,
            lineHeight: 1.75,
            textAlign: "right",
          }}
        >
          {ayahs.map((a) => (
            <div key={a.verseKey}>{a.arabic}</div>
          ))}
        </div>
        <div
          style={{
            color: C.inkSoft,
            fontFamily: F.text,
            fontSize: twin ? (story ? 54 : 48) : story ? 46 : 40,
            lineHeight: 1.45,
          }}
        >
          {ayahs.map((a) => (
            <div key={a.verseKey}>{a.translation}</div>
          ))}
        </div>
        <div
          style={{
            color: C.inkFaint,
            fontFamily: F.ui,
            fontSize: 34,
            fontWeight: 500,
          }}
        >
          {reference(ayahs)}
        </div>
      </div>
      <Footer lead="Sit with it on MindfulVerse" credit={TRANSLATION_CREDIT} />
    </Frame>
  );
}

const DONE_SHOWN = 9;

function KhatmCard({ story }: { story: boolean }) {
  const size = story ? 88 : 62;
  // A square turned 45 degrees is about 1.41 times as tall as its box, so
  // rows need that much more room or the diamonds touch.
  const rowGap = Math.round(size * 0.42) + (story ? 34 : 18);
  return (
    <Frame story={story} dark>
      <div
        style={{
          color: C.cotton,
          fontFamily: F.ui,
          fontSize: story ? 104 : 92,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          lineHeight: 1.05,
        }}
      >
        A juz a day this Ramadan.
      </div>
      <div
        style={{
          columnGap: 0,
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          justifyItems: "center",
          rowGap,
        }}
      >
        {Array.from({ length: 30 }, (_, i) => {
          const n = i + 1;
          const done = n <= DONE_SHOWN;
          const today = n === DONE_SHOWN + 1;
          return (
            <div
              key={n}
              style={{
                alignItems: "center",
                background: done ? C.cotton : "transparent",
                border: `3px solid ${C.cotton}`,
                borderRadius: 8,
                display: "flex",
                height: size,
                justifyContent: "center",
                outline: today ? `3px solid ${C.nightIndigo}` : undefined,
                outlineOffset: 8,
                transform: "rotate(45deg)",
                width: size,
              }}
            >
              <span
                style={{
                  color: done ? C.indigoDeep : C.cotton,
                  fontFamily: F.ui,
                  fontSize: size * 0.38,
                  fontWeight: 600,
                  transform: "rotate(-45deg)",
                }}
              >
                {n}
              </span>
            </div>
          );
        })}
      </div>
      <Footer lead="Start your Khatm plan on MindfulVerse." dark />
    </Frame>
  );
}

function WhyCard({ story }: { story: boolean }) {
  return (
    <Frame story={story}>
      <div style={{ display: "grid", gap: 8 }}>
        <div
          dir="rtl"
          lang="ar"
          style={{
            color: C.indigoDeep,
            fontFamily: F.arabic,
            fontSize: story ? 150 : 124,
            lineHeight: 1.4,
            textAlign: "right",
          }}
        >
          {arabicSurahName(12)}
        </div>
        <div
          style={{
            color: C.indigoDeep,
            fontFamily: F.ui,
            fontSize: story ? 92 : 80,
            fontWeight: 600,
            letterSpacing: "-0.03em",
          }}
        >
          {surahName(12)}
        </div>
      </div>
      <div style={{ display: "grid", gap: 24 }}>
        <div
          style={{
            color: C.indigo,
            fontFamily: F.ui,
            fontSize: story ? 48 : 42,
            fontWeight: 600,
          }}
        >
          Why it was revealed
        </div>
        <div
          style={{
            borderLeft: `6px solid ${C.wash}`,
            color: C.ink,
            fontFamily: F.text,
            fontSize: story ? 50 : 42,
            lineHeight: 1.5,
            paddingLeft: 34,
          }}
        >
          {whyFirstSentence()}
        </div>
      </div>
      <Footer
        lead="Read the rest on MindfulVerse."
        credit={INTRO_CREDIT_SHORT}
      />
    </Frame>
  );
}

export function Cards({ card, story }: CardProps & { story: boolean }) {
  switch (card) {
    case "feeling-anxious": {
      return <FeelingCard id="anxious" story={story} />;
    }
    case "feeling-grateful": {
      return <FeelingCard id="grateful" story={story} />;
    }
    case "feeling-lonely": {
      return <FeelingCard id="lonely" story={story} />;
    }
    case "khatm": {
      return <KhatmCard story={story} />;
    }
    default: {
      return <WhyCard story={story} />;
    }
  }
}

export const CARD_IDS: CardId[] = [
  "feeling-anxious",
  "feeling-grateful",
  "feeling-lonely",
  "khatm",
  "why-yusuf",
];
