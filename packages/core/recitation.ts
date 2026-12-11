// Listening to a surah: Abdul Basit Abd us-Samad's murattal, streamed from
// Quran Foundation's audio server (never stored or cached by the app), with
// QUL's timings telling which ayah and word is being recited.
import type { WordRange } from "./similar";

/** [word, start, end]: a word number (counted as in markShared) and when it
 *  is recited, in ms from the start of its ayah. */
export type WordTiming = [word: number, start: number, end: number];

/** [from, to, words]: an ayah's place in the surah file, in ms. */
export type AyahTiming = [from: number, to: number, words: WordTiming[]];

/** recitation/{surah}.json. `ayahs[i]` is ayah i + 1. */
export interface SurahRecitation {
  /** The audio file's length in ms, as the source gives it. */
  duration: number;
  ayahs: AyahTiming[];
}

export const RECITATION_CREDIT =
  "Recitation by Abdul Basit Abd us-Samad (murattal), from Quran Foundation";
export const RECITATION_OFFLINE =
  "Recitation needs a connection. You can listen again once you are online.";
export const RECITATION_FAILED =
  "The recitation could not play just now. Please try again.";

export const RECITATION_HOST = "download.quranicaudio.com";

// Al-Baqarah's timings overlap and run past their ayahs, so it has no file
// until better timings come. scripts/data.test.mjs keeps this list honest.
const NO_TIMINGS = new Set([2]);

export const hasRecitation = (surah: number): boolean =>
  Number.isInteger(surah) &&
  surah >= 1 &&
  surah <= 114 &&
  !NO_TIMINGS.has(surah);

/** Streamed from Quran Foundation, as their developer terms ask. */
export const recitationAudioUrl = (surah: number): string =>
  `https://${RECITATION_HOST}/qdc/abdul_baset/murattal/${surah}.mp3`;

export interface Recited {
  ayah: number;
  /** The words being recited now; empty between words. */
  words: readonly number[];
}

/** The ayah and words being recited `ms` into the surah file. Between two
 *  ayahs it stays on the last one begun; before the first it is ayah 1. */
export function recitedAt(timing: SurahRecitation, ms: number): Recited {
  const { ayahs } = timing;
  let lo = 0;
  let hi = ayahs.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if ((ayahs[mid]?.[0] ?? 0) <= ms) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  const [from = 0, , words = []] = ayahs[lo] ?? [];
  const into = ms - from;
  return {
    ayah: lo + 1,
    words: words
      .filter(([, start, end]) => into >= start && into < end)
      .map(([word]) => word),
  };
}

/** Where ayah `ayah` begins, in seconds into the file. */
export const ayahStartSeconds = (
  timing: SurahRecitation,
  ayah: number
): number => (timing.ayahs[ayah - 1]?.[0] ?? 0) / 1000;

/** The recited words as markShared ranges. */
export const wordRanges = (words: readonly number[]): WordRange[] =>
  words.map((w) => [w, w]);

/** The player, as both apps show it. */
export type Recital =
  | { status: "idle" | "offline" | "failed" }
  | {
      status: "loading" | "playing" | "paused";
      ayah: number;
      words: readonly number[];
    };

export type RecitalEvent =
  | { type: "start"; ayah: number }
  | { type: "playing" | "paused" | "stop" | "offline" | "failed" }
  | { type: "at"; at: Recited };

export const IDLE: Recital = { status: "idle" };

const sameWords = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((w, i) => w === b[i]);

/** Returns `state` itself when nothing a reader sees has changed, so a
 *  position update many times a second re-renders only on a new word. */
export function recite(state: Recital, event: RecitalEvent): Recital {
  const active = "ayah" in state ? state : null;
  switch (event.type) {
    case "start": {
      return { ayah: event.ayah, status: "loading", words: [] };
    }
    case "playing": {
      return active && active.status !== "playing"
        ? { ...active, status: "playing" }
        : state;
    }
    case "paused": {
      return active && active.status !== "paused"
        ? { ...active, status: "paused" }
        : state;
    }
    case "at": {
      const { ayah, words } = event.at;
      return active && (active.ayah !== ayah || !sameWords(active.words, words))
        ? { ...active, ayah, words }
        : state;
    }
    case "stop": {
      return state.status === "idle" ? state : IDLE;
    }
    case "offline": {
      return { status: "offline" };
    }
    case "failed": {
      return { status: "failed" };
    }
    default: {
      return state;
    }
  }
}

/** The surah's own verse play button. */
export const listenFromLabel = (verseKey: string): string =>
  `Listen from verse ${verseKey}`;

/** What the player says it is doing. */
export function recitalLine(state: Recital): string {
  switch (state.status) {
    case "loading": {
      return `Starting at verse ${state.ayah}`;
    }
    case "playing": {
      return `Verse ${state.ayah}`;
    }
    case "paused": {
      return `Paused at verse ${state.ayah}`;
    }
    case "offline": {
      return RECITATION_OFFLINE;
    }
    case "failed": {
      return RECITATION_FAILED;
    }
    default: {
      return "";
    }
  }
}
