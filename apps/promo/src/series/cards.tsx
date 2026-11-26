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

export const SITE = "mindfulverse.app";
export const TRANSLATION_CREDIT =
  "Translation: ClearQuran, Talal Itani (CC BY-NC-ND 4.0)";
export const COMMENTARY_CREDIT =
  "Commentary: Tafsir Ibn Kathir (Abridged), Darussalam";
export const CRICKETS = staticFile("audio/night-crickets-mixkit-1783.mp3");
export const RECITATION_CREDIT =
  "Recitation: Sheikh Ahmad bin Talib bin Humaid";

// ---- Recitation (public/audio/recitation, see CREDITS.md) ----

/** How loud he recites, and how long a verse card shows before his first
 *  word and after his last (frames at 30 fps). */
export const RECITE_VOLUME = 0.9;
export const RECITE_LEAD = 15;
export const RECITE_TAIL = 24;

/** One verse's recording, played whole and unaltered. */
export const recitation = (surah: number, ayah: number) =>
  staticFile(
    `audio/recitation/humaid-${String(surah).padStart(3, "0")}${String(ayah).padStart(3, "0")}.mp3`
  );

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

const SENTENCE_END = /(?<=[.?!”])\s+/u;

/** A verse's English cut into its own sentences, so each can rise on its
 *  own; joined back with single spaces it must equal the original. */
export function sentencesOf(text: string): string[] {
  const parts = text.split(SENTENCE_END);
  if (parts.join(" ") !== text) {
    throw new Error("Splitting the translation changed its text");
  }
  return parts;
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

export function Arabic({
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
export function English({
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
  children,
}: {
  t: number;
  reference: ReactNode;
  arabic: string;
  top: number;
  bottom: number;
  arSize?: number;
  enSize?: number;
  /** When the Arabic rises in. */
  arAt?: number;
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
      <Arabic t={t} at={arAt} size={arSize}>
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
