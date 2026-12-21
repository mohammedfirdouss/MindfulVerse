// Shared pieces of the verse-detail series (In groups, The weakest house, and
// the episodes after): the verse block, the Ibn Kathir card, the credits, the
// end card, the Arabic font gate, the recitation files, and the cricket level
// curve. Verse text and
// commentary are always read from the app's data, never retyped.
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
} from "remotion";

import { C, F } from "../brand";
import { Mark, ease, rise } from "../kit";
import { Narration, Note } from "../SitWith";
import alafasySegments from "./alafasy-segments.json";

export const SITE = "mindfulverse.app";
export const TRANSLATION_CREDIT =
  "Translation: ClearQuran, Talal Itani (CC BY-NC-ND 4.0)";
export const COMMENTARY_CREDIT =
  "Commentary: Tafsir Ibn Kathir (Abridged), Darussalam";
export const CRICKETS = staticFile("audio/night-crickets-mixkit-1783.mp3");
export const RECITATION_CREDIT = "Recitation: Mishary Rashid Alafasy";

// ---- Recitation (public/audio/recitation, see CREDITS.md) ----

/** How loud he recites, how long the first verse card shows before his
 *  recording starts, and how long each card holds after his last word
 *  (frames at 30 fps). */
export const RECITE_VOLUME = 0.9;
export const RECITE_LEAD = 15;
export const RECITE_TAIL = 24;
const FPS = 30;

/** One verse's recording, played whole and unaltered. */
export const recitation = (surah: number, ayah: number, reciter = "alafasy") =>
  staticFile(
    `audio/recitation/${reciter}-${String(surah).padStart(3, "0")}${String(ayah).padStart(3, "0")}.mp3`
  );

/** A frame count from milliseconds into a recording. */
export const frameAt = (ms: number) => Math.round((ms * FPS) / 1000);

/** One recited verse: its tokens (the app's Arabic, split on whitespace),
 *  which of them he recites, the frame each starts on and the frame his
 *  last word ends on, from quran.com's word timings for these exact files.
 *  A token with no Arabic letter (the rub al-hizb mark «۞» opening 18:32)
 *  is not a word: it has no timing, takes the start of the word after it,
 *  and is never lit. */
export interface Recited {
  key: string;
  words: string[];
  spoken: boolean[];
  starts: number[];
  end: number;
  /** Frames the verse's card holds: until his last word ends, plus a
   *  pause; the next verse's recording starts right after. */
  hold: number;
  /** Where he goes back and recites words again: the frame and the word. */
  again?: readonly { at: number; word: number }[];
}

/** A letter of the Arabic script (not a mark such as «۞» or «ۚ»). */
const ARABIC_LETTER = /(?=\p{Script=Arabic})\p{L}/u;

type Segments = Readonly<Record<string, readonly (readonly number[])[]>>;

/** A verse's word timings, failing loudly unless they cover its Arabic word
 *  for word. */
export function recited(
  surah: number,
  ayah: number,
  arabic: string,
  timings: Segments = alafasySegments
): Recited {
  const key = `${surah}:${ayah}`;
  const words = arabic.split(/\s+/u);
  const spoken = words.map((w) => ARABIC_LETTER.test(w));
  const count = spoken.filter(Boolean).length;
  const segments = timings[key];
  if (segments === undefined) {
    throw new Error(`No word timings for ${key}`);
  }
  if (segments.length !== count) {
    throw new Error(`${key} has ${count} words but ${segments.length} timings`);
  }
  // A word may take no time of its own (18:42's «عَلَىٰ» runs into the next
  // one), but none may start before the one ahead of it or end before it
  // starts.
  for (const [i, s] of segments.entries()) {
    if (s[0] !== i || s[1] > s[2] || s[1] < (segments[i - 1]?.[2] ?? 0)) {
      throw new Error(`${key}: timing ${i} is out of order`);
    }
  }
  const end = frameAt(segments.at(-1)?.[2] ?? 0);
  // Each token's start: a word's own, or for a mark, the next word's.
  const starts: number[] = [];
  let next = segments.length - 1;
  for (let i = words.length - 1; i >= 0; i -= 1) {
    if (spoken[i]) {
      starts[i] = frameAt(segments[next][1]);
      next -= 1;
    } else {
      starts[i] = starts[i + 1] ?? end;
    }
  }
  return { end, hold: end + RECITE_TAIL, key, spoken, starts, words };
}

/** The index of the one word of a verse that is exactly `word`. */
export function wordIndex(verse: Recited, word: string): number {
  const i = verse.words.indexOf(word);
  if (i === -1 || verse.words.lastIndexOf(word) !== i) {
    throw new Error(`${verse.key} has no single word ${word}`);
  }
  return i;
}

/** The frame (into its recording) where `word` of a verse starts. */
export const startOf = (verse: Recited, word: string) =>
  verse.starts[wordIndex(verse, word)];

/** Where each of several verses recited back to back starts, in frames
 *  from the first one's start, and where the last one's card ends. */
export const backToBack = (verses: readonly Recited[]) =>
  verses.map((_, i) => verses.slice(0, i).reduce((sum, v) => sum + v.hold, 0));

// ---- Data, verbatim ----

interface VerseRow {
  ayah: number;
  arabic: string;
  translation: string;
}

/** One verse of a surah's data file, or a loud failure. */
export function verseOf(
  surah: readonly VerseRow[],
  ayah: number,
  label: string
): VerseRow {
  const verse = surah.find((v) => v.ayah === ayah);
  if (!verse) {
    throw new Error(`${label}:${ayah} is missing from the data`);
  }
  return verse;
}

/** An exact substring of a tafsir entry, or a loud failure. */
export function quoteFrom(
  tafsir: Readonly<Record<string, string>>,
  key: string,
  quote: string
): string {
  const entry = tafsir[key];
  if (entry === undefined) {
    throw new Error(`Tafsir entry ${key} is missing`);
  }
  if (!entry.includes(quote)) {
    throw new Error(`Tafsir entry ${key} no longer contains: ${quote}`);
  }
  return quote;
}

/** Hold the render until the Uthmanic face is ready, so no still or frame
 *  ever shows Arabic in a fallback font. */
export function useArabicFont(sample: string) {
  const [handle] = useState(() => delayRender("UthmanicHafs"));
  useEffect(() => {
    document.fonts
      .load(`48px ${F.arabic}`, sample)
      .then(() => continueRender(handle))
      .catch(() => continueRender(handle));
  }, [handle, sample]);
}

// ---- The verse card ----

/** The gold of the series (the commentary card's border): the word he is
 *  reciting. Words still to come sit dimmed. */
export const RECITING_GOLD = "#c9a66b";
const TO_COME = 0.55;

/** What drives the word highlight on a card: the verse, the index of the
 *  card's first word in it, and the card frame its recording starts on. */
export interface Recite {
  verse: Recited;
  first?: number;
  at: number;
}

/** The word of the verse being recited at card frame `t`: the last one
 *  started, held lit until the next one starts (and the last until the
 *  card leaves); -1 before his first word. */
export function recitingAt(recite: Recite, t: number): number {
  const into = t - recite.at;
  let now = -1;
  for (const [i, s] of recite.verse.starts.entries()) {
    if (recite.verse.spoken[i] && s <= into) {
      now = i;
    }
  }
  return now;
}

/** The word he is on when he has gone back to repeat a phrase, or else the
 *  last one started. */
function litAt(recite: Recite, t: number, reached: number): number {
  const into = t - recite.at;
  const since = recite.verse.starts[reached] ?? 0;
  let lit = reached;
  for (const again of recite.verse.again ?? []) {
    if (again.at <= into && again.at > since) {
      lit = again.word;
    }
  }
  return lit;
}

/** A card's Arabic as whole-word spans between the original spaces (so the
 *  letters join and the lines wrap exactly as in one string), coloured by
 *  where he is in the verse. */
const WORD_GAP = /(\s+)/u;

function RecitedWords({
  t,
  recite,
  children,
}: {
  t: number;
  recite: Recite;
  children: string;
}) {
  // Words at even places, the original spaces between them at odd ones
  // (18:32 keeps «۞» to its first word with a no-break space).
  const parts = children.split(WORD_GAP);
  const words = parts.filter((_, k) => k % 2 === 0);
  const first = recite.first ?? 0;
  const own = recite.verse.words.slice(first, first + words.length);
  if (own.length !== words.length || own.some((w, j) => w !== words[j])) {
    throw new Error(`${recite.verse.key}: the card's Arabic is not its words`);
  }
  const last = first + words.length - 1;
  const reached = Math.min(recitingAt(recite, t), last);
  const now = litAt(recite, t, reached);
  return (
    <>
      {words.map((word, j) => {
        const i = first + j;
        const style = recite.verse.spoken[i]
          ? i === now
            ? { color: RECITING_GOLD }
            : i > reached
              ? { opacity: TO_COME }
              : undefined
          : undefined;
        return (
          <span key={`${recite.verse.key}-${i}`}>
            {j === 0 ? null : parts[2 * j - 1]}
            <span style={style}>{word}</span>
          </span>
        );
      })}
    </>
  );
}

export function Arabic({
  t,
  at = 0,
  size = 46,
  recite,
  children,
}: {
  t: number;
  at?: number;
  size?: number;
  /** While he recites: highlight the word he is on, and no rise. */
  recite?: Recite;
  children: string;
}) {
  return (
    <p
      lang="ar"
      dir="rtl"
      style={{
        ...(recite === undefined ? rise(t, at, 20, 16) : {}),
        color: "#efe3c4",
        fontFamily: F.arabic,
        fontSize: size,
        lineHeight: 1.65,
        margin: 0,
        textAlign: "center",
        textWrap: "balance",
      }}
    >
      {recite === undefined ? (
        children
      ) : (
        <RecitedWords t={t} recite={recite}>
          {children}
        </RecitedWords>
      )}
    </p>
  );
}

/** A verse's English: on a recited card it shows whole from the start, so
 *  nothing lags behind him; elsewhere a sentence may rise in at `at`. */
export function English({
  t,
  at,
  children,
}: {
  t: number;
  at?: number;
  children: string;
}) {
  return (
    <span style={at === undefined ? undefined : rise(t, at, 18, 14)}>
      {children}{" "}
    </span>
  );
}

/** The verse block: reference, then the Arabic (the main text) and its
 *  English as one block, centred between `top` and `bottom`. */
export function VerseBlock({
  t,
  reference,
  arabic,
  top,
  bottom,
  arSize = 68,
  enSize = 42,
  arAt = 0,
  recite,
  children,
}: {
  t: number;
  reference: ReactNode;
  arabic: string;
  top: number;
  bottom: number;
  arSize?: number;
  enSize?: number;
  /** When the Arabic rises in (cards without recitation). */
  arAt?: number;
  /** The recitation under the card, for the word highlight. */
  recite?: Recite;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: bottom - top,
        justifyContent: "center",
        left: 70,
        position: "absolute",
        right: 70,
        top,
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
        {reference}
      </div>
      <Arabic t={t} at={arAt} size={arSize} recite={recite}>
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

/** Where a credit's line sits, and how far up a second line stacks. */
const CREDIT_TOP = 1846;
const CREDIT_LINE = 44;

/** A source credit, small at the bottom over a dark fade. `above` stacks a
 *  second line over it (the reciter, while he recites), so the first line
 *  never moves between scenes. */
export function Credit({
  children,
  above,
}: {
  children: ReactNode;
  above?: ReactNode;
}) {
  return (
    <>
      <div
        style={{
          background:
            above === undefined
              ? "linear-gradient(180deg, rgba(5,6,11,0) 0%, rgba(5,6,11,0.85) 100%)"
              : "linear-gradient(180deg, rgba(5,6,11,0) 0%, rgba(5,6,11,0.8) 45%, rgba(5,6,11,0.92) 100%)",
          bottom: 0,
          height: above === undefined ? 160 : 160 + CREDIT_LINE * 2,
          left: 0,
          position: "absolute",
          right: 0,
        }}
      />
      {above === undefined ? null : (
        <Note top={CREDIT_TOP - CREDIT_LINE}>
          <span style={{ fontSize: 30 }}>{above}</span>
        </Note>
      )}
      <Note top={CREDIT_TOP}>
        <span style={{ fontSize: 30 }}>{children}</span>
      </Note>
    </>
  );
}

/** A card of Ibn Kathir's words. */
export function CommentaryCard({
  t,
  top = 520,
  children,
}: {
  t: number;
  top?: number;
  children: ReactNode;
}) {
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
        top,
      }}
    >
      {children}
    </div>
  );
}

// ---- The close ----

export function EndCard({ t }: { t: number }) {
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

/** The close of the later episodes: the mark and "Read it in
 *  MindfulVerse". */
export function ReadItCard({ t }: { t: number }) {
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

// ---- Sound ----

/** A volume curve through frame and level pairs, eased between each pair. */
export function levelCurve(levels: readonly (readonly [number, number])[]) {
  const frames = levels.map(([at]) => at);
  const values = levels.map(([, v]) => v);
  return (f: number) =>
    interpolate(f, frames, values, {
      easing: ease.inOut,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
}
