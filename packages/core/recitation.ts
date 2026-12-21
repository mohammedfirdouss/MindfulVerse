// Listening to a surah, recited by one of four reciters from Quran
// Foundation. The timings come at run time from our `recitation` server
// function, which asks Quran Foundation; neither they nor the audio are ever
// bundled, and the audio streams from Quran Foundation's server.
import type { WordRange } from "./similar";

/** [word, start, end]: a word number (counted as in markShared) and when it
 *  is recited, in ms from the start of its ayah. */
export type WordTiming = [word: number, start: number, end: number];

/** [from, to, words]: an ayah's place in the surah file, in ms. */
export type AyahTiming = [from: number, to: number, words: WordTiming[]];

/** What the recitation function returns. `ayahs[i]` is ayah i + 1. */
export interface SurahRecitation {
  audio: string;
  ayahs: AyahTiming[];
}

export const RECITERS = [
  {
    id: "husary",
    name: "Mahmoud Khalil al-Husary (murattal)",
    qf: 6,
    short: "al-Husary",
  },
  {
    id: "minshawi",
    name: "Muhammad Siddiq al-Minshawi (murattal)",
    qf: 9,
    short: "al-Minshawi",
  },
  { id: "sudais", name: "Abdur-Rahman as-Sudais", qf: 3, short: "as-Sudais" },
  { id: "shuraym", name: "Sa’ud ash-Shuraym", qf: 10, short: "ash-Shuraym" },
] as const;

export type ReciterId = (typeof RECITERS)[number]["id"];
export type Reciter = (typeof RECITERS)[number];

export const DEFAULT_RECITER: ReciterId = "husary";

export const reciterById = (id: string): Reciter | undefined =>
  RECITERS.find((r) => r.id === id);

export const recitationCredit = (id: ReciterId): string =>
  `Recitation by ${reciterById(id)?.name ?? ""}, from Quran Foundation`;

const RECITER_KEY = "mindfulverse.reciter.v1";

/** The reciter chosen on this device. */
export function getReciter(): ReciterId {
  try {
    return (
      reciterById(localStorage.getItem(RECITER_KEY) ?? "")?.id ??
      DEFAULT_RECITER
    );
  } catch {
    return DEFAULT_RECITER;
  }
}

export function saveReciter(id: ReciterId): void {
  try {
    localStorage.setItem(RECITER_KEY, id);
  } catch {
    /* storage unavailable: the choice lasts this visit */
  }
}

export const RECITATION_OFFLINE =
  "Recitation needs a connection. You can listen again once you are online.";
export const RECITATION_FAILED =
  "The recitation could not play just now. Please try again.";
export const RECITATION_UNAVAILABLE =
  "This recitation isn’t ready for this surah yet. Try another reciter.";

// Audio is only ever streamed from Quran Foundation's own server.
const AUDIO_URL = /^https:\/\/download\.quranicaudio\.com\/[\w./-]+\.mp3$/u;

const isAudioUrl = (url: unknown): url is string =>
  typeof url === "string" && AUDIO_URL.test(url);

// Below this the words can't have been recited: the timings are wrong.
export const MIN_MS_PER_WORD = 250;
// Word timings may run this far past their ayah's edges.
const WORD_SLACK_MS = 500;
// Ayahs may touch or overlap by this much.
const AYAH_SLACK_MS = 50;

/** Quran Foundation's chapter recitation, as much of it as we read. */
export interface QfAudioFile {
  audio_url?: unknown;
  timestamps?: {
    verse_key?: unknown;
    timestamp_from?: unknown;
    timestamp_to?: unknown;
    segments?: unknown;
  }[];
}

const isNumber = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n);

/** The surah's timings in our shape, or null when they don't hold together:
 *  an ayah missing or out of order, ayahs overlapping, a word outside its
 *  ayah, or words recited impossibly fast. `wordCounts[i]` is the number of
 *  words in ayah i + 1. An ayah whose word numbers run past its end keeps
 *  its own timing but lights no words. */
export function checkRecitation(
  surah: number,
  file: QfAudioFile,
  wordCounts: readonly number[]
): SurahRecitation | null {
  const stamps = file.timestamps;
  if (!(isAudioUrl(file.audio_url) && Array.isArray(stamps))) {
    return null;
  }
  if (stamps.length !== wordCounts.length) {
    return null;
  }
  const ayahs: AyahTiming[] = [];
  let before = 0;
  for (const [i, stamp] of stamps.entries()) {
    const from = stamp.timestamp_from;
    const to = stamp.timestamp_to;
    const count = wordCounts[i] ?? 0;
    const inOrder =
      stamp.verse_key === `${surah}:${i + 1}` &&
      isNumber(from) &&
      isNumber(to) &&
      from < to &&
      from >= before - AYAH_SLACK_MS &&
      (to - from) / count >= MIN_MS_PER_WORD;
    if (!inOrder) {
      return null;
    }
    const raw = Array.isArray(stamp.segments) ? stamp.segments : [];
    let words: WordTiming[] = raw
      .filter(
        (w): w is [number, number, number] =>
          Array.isArray(w) &&
          w.length === 3 &&
          w.every(isNumber) &&
          (w[1] as number) < (w[2] as number)
      )
      .map(([w, start, end]) => [w, start - from, end - from]);
    if (words.some(([w]) => !Number.isInteger(w) || w < 1 || w > count)) {
      words = [];
    }
    const outside = words.some(
      ([, start, end]) =>
        start < -WORD_SLACK_MS || end > to - from + WORD_SLACK_MS
    );
    if (outside) {
      return null;
    }
    ayahs.push([from, to, words]);
    before = to;
  }
  return { audio: file.audio_url, ayahs };
}

/** Checks a reply from the recitation function before the app trusts it. */
export function parseRecitation(json: unknown): SurahRecitation {
  const r = json as Partial<SurahRecitation> | null;
  const ok =
    r !== null &&
    typeof r === "object" &&
    isAudioUrl(r.audio) &&
    Array.isArray(r.ayahs) &&
    r.ayahs.length > 0 &&
    r.ayahs.every(
      (a) =>
        Array.isArray(a) &&
        isNumber(a[0]) &&
        isNumber(a[1]) &&
        Array.isArray(a[2]) &&
        a[2].every(
          (w) => Array.isArray(w) && w.length === 3 && w.every(isNumber)
        )
    );
  if (!ok) {
    throw new TypeError("Unexpected recitation reply");
  }
  return r as SurahRecitation;
}

/** Every word of each ayah timed. Quran Foundation sometimes times fewer
 *  words than our text has: one left out near the end, or two of ours read
 *  as one. The words it never reaches share the time from the start of the
 *  last word it does reach to the ayah's end, so each lights in turn.
 *  Timings after that word stray back into the ayah and are dropped.
 *  `wordCounts[i]` is the number of words in ayah i + 1. */
export function timeEveryWord(
  timing: SurahRecitation,
  wordCounts: readonly number[]
): SurahRecitation {
  const ayahs = timing.ayahs.map((ayah, i): AyahTiming => {
    const [from, to, words] = ayah;
    const count = wordCounts[i] ?? 0;
    const reached = Math.max(0, ...words.map(([w]) => w));
    if (reached === 0 || reached >= count) {
      return ayah;
    }
    const last = words.map(([w]) => w).lastIndexOf(reached);
    const [, start = 0, end = 0] = words[last] ?? [];
    const shares = count - reached + 1;
    const step = (Math.max(to - from, end) - start) / shares;
    const rest = Array.from({ length: shares }, (_, k): WordTiming => [
      reached + k,
      Math.round(start + k * step),
      Math.round(start + (k + 1) * step),
    ]);
    return [from, to, [...words.slice(0, last), ...rest]];
  });
  return { ...timing, ayahs };
}

export type RecitationProblem = "offline" | "failed" | "unavailable";

export class RecitationError extends Error {
  readonly problem: RecitationProblem;
  constructor(problem: RecitationProblem) {
    super(`Recitation ${problem}`);
    this.name = "RecitationError";
    this.problem = problem;
  }
}

const HTTP_NOT_FOUND = 404;

/** fetch, as far as loading a recitation needs it. */
export type RecitationGet = (
  url: string
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
const loaded = new Map<string, Promise<SurahRecitation>>();

/** A surah's timings from the recitation function at `base`, with every
 *  word timed, kept for the session. `wordCounts[i]` is the number of words
 *  in ayah i + 1. Throws a RecitationError saying what went wrong. */
export function loadRecitation(
  base: string,
  reciter: ReciterId,
  surah: number,
  wordCounts: readonly number[],
  get: RecitationGet = fetch
): Promise<SurahRecitation> {
  const key = `${reciter}:${surah}`;
  const known = loaded.get(key);
  if (known) {
    return known;
  }
  const pending = (async () => {
    let res: Awaited<ReturnType<RecitationGet>>;
    try {
      res = await get(`${base}/?reciter=${reciter}&surah=${surah}`);
    } catch {
      throw new RecitationError("offline");
    }
    if (res.status === HTTP_NOT_FOUND) {
      throw new RecitationError("unavailable");
    }
    if (!res.ok) {
      throw new RecitationError("failed");
    }
    try {
      return timeEveryWord(parseRecitation(await res.json()), wordCounts);
    } catch {
      throw new RecitationError("failed");
    }
  })();
  loaded.set(key, pending);
  // A failure is not kept, so "Listen" can try again.
  pending.catch(() => loaded.delete(key));
  return pending;
}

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
  | { status: "idle" | RecitationProblem }
  | {
      status: "loading" | "playing" | "paused";
      ayah: number;
      words: readonly number[];
    };

export type RecitalEvent =
  | { type: "start"; ayah: number }
  | { type: "playing" | "paused" | "stop" | RecitationProblem }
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
    default: {
      return { status: event.type };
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
    case "unavailable": {
      return RECITATION_UNAVAILABLE;
    }
    default: {
      return "";
    }
  }
}
