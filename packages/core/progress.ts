import { parseSurahNumber } from "./circleSurah";
import { localDay, timeAfter } from "./installId";
import { KHATM_KEY, readKhatm, replaceKhatm, validDay } from "./khatm";
import { ayahCount } from "./surahNames";
import { markProgressDirty } from "./syncFlags";
// Progress: visit streak + tadabbur session completion/resume. Lives in
// localStorage, mirroring journal.ts; sync/engine.ts backs it up when signed in.
import type { LocalProgress } from "./types";

const VISITS_KEY = "mindfulverse.visits.v1"; // string[] of YYYY-MM-DD
const SESSIONS_KEY = "mindfulverse.sessionProgress.v1";

export interface SessionProgress {
  /** Highest step index reached (intro = -1). */
  step: number;
  completedAt?: number; // epoch ms, present once finished
}

type SessionProgressMap = Record<string, SessionProgress>;

const today = (): string => localDay(new Date());

/** Storage can be blocked or full; a failed write is dropped, never thrown. */
function safeSet(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** The stored JSON, or null when it is missing or can't be read. */
function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

const isTime = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Al-Baqarah's, the most any surah has. */
const MAX_AYAH = 286;
const isAyah = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MAX_AYAH;

// The parsers below read this device's storage and the account's progress row.
// Each keeps the good items and drops the bad ones.

/** The items of a stored map that `parse` can read. */
function parseMap<T>(
  raw: unknown,
  parse: (item: Record<string, unknown>, key: string) => T | null
): Record<string, T> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const good: [string, T][] = [];
  for (const [key, item] of Object.entries(raw)) {
    const parsed = item && typeof item === "object" ? parse(item, key) : null;
    if (parsed) {
      good.push([key, parsed]);
    }
  }
  return Object.fromEntries(good);
}

export function parseVisits(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter(validDay) : [];
}

const readVisits = (): string[] => parseVisits(readJson(VISITS_KEY));

/** Record today's visit (idempotent). Call once on app open. */
export function recordVisit(): void {
  const visits = readVisits();
  const t = today();
  if (!visits.includes(t)) {
    visits.push(t);
    // keep at most a year of history
    if (safeSet(VISITS_KEY, visits.slice(-366))) {
      markProgressDirty();
    }
  }
}

/** Consecutive days ending today (or yesterday, so a morning visit keeps the chain). */
export function currentStreak(): number {
  const visits = new Set(readVisits());
  if (visits.size === 0) {
    return 0;
  }
  let streak = 0;
  const cursor = new Date();
  // allow the chain to be anchored at yesterday if today hasn't been recorded yet
  if (!visits.has(today())) {
    cursor.setDate(cursor.getDate() - 1);
  }
  for (;;) {
    if (!visits.has(localDay(cursor))) {
      break;
    }
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Whole days between `today` and the latest visit before it; 0 when there
 *  is none. Both are YYYY-MM-DD local days. */
export function daysAwayBefore(visits: string[], todayDay: string): number {
  let latest = "";
  for (const v of visits) {
    if (v < todayDay && v > latest) {
      latest = v;
    }
  }
  if (!latest) {
    return 0;
  }
  const ms =
    Date.parse(`${todayDay}T12:00:00Z`) - Date.parse(`${latest}T12:00:00Z`);
  return Number.isFinite(ms) ? Math.round(ms / 86_400_000) : 0;
}

/** Days since the visit before today: 1 means yesterday, 0 means a first
 *  visit. Home uses it to welcome someone back after a break. */
export function daysAway(): number {
  return daysAwayBefore(readVisits(), today());
}

/** A finished session stays finished even when its step is damaged. */
export function parseSessionProgress(raw: unknown): SessionProgressMap {
  return parseMap(raw, ({ completedAt, step }) => {
    const done = isTime(completedAt) ? { completedAt } : null;
    if (Number.isInteger(step)) {
      return { step: Number(step), ...done };
    }
    return done && { step: 0, ...done };
  });
}

const readSessions = (): SessionProgressMap =>
  parseSessionProgress(readJson(SESSIONS_KEY));

function writeSessions(map: SessionProgressMap): boolean {
  return safeSet(SESSIONS_KEY, map);
}

export function getSessionProgress(id: string): SessionProgress | undefined {
  return readSessions()[id];
}

export function getAllSessionProgress(): Record<string, SessionProgress> {
  return readSessions();
}

/** Record the furthest step reached in a session (never regresses). */
export function recordSessionStep(id: string, step: number): void {
  const map = readSessions();
  const prev = map[id];
  if (!prev || step > prev.step) {
    map[id] = { ...prev, step };
    if (writeSessions(map)) {
      markProgressDirty();
    }
  }
}

const SURAH_TADABBUR_KEY = "mindfulverse.surahTadabbur.v1";

export interface SurahTadabburProgress {
  /** Last ayah number the user pondered in this surah. */
  ayah: number;
  updatedAt: number; // epoch ms
}

type SurahTadabburMap = Record<string, SurahTadabburProgress>;

/** A place whose time is damaged is kept as the oldest. */
export function parseSurahTadabbur(raw: unknown): SurahTadabburMap {
  return parseMap(raw, ({ ayah, updatedAt }, surah) =>
    parseSurahNumber(surah) !== null && isAyah(ayah)
      ? { ayah, updatedAt: isTime(updatedAt) ? updatedAt : 0 }
      : null
  );
}

const readSurahTadabbur = (): SurahTadabburMap =>
  parseSurahTadabbur(readJson(SURAH_TADABBUR_KEY));

/** Where this device is in each surah. The account keeps only the furthest
 *  ayah, so the verse last opened, finishing and "Not now" stay here. */
const SURAH_PLACES_KEY = "mindfulverse.surahPlaces.v1";

interface SurahPlace {
  ayah: number;
  /** The account's `updatedAt` when this was saved. Once another device moves
   *  the surah on, that is newer and this place no longer counts. */
  updatedAt: number;
  finished: boolean;
  /** It was finished before, even if it is being read again now. */
  finishedBefore: boolean;
  hidden: boolean;
}

const readSurahPlaces = (): Record<string, SurahPlace> =>
  parseMap(
    readJson(SURAH_PLACES_KEY),
    ({ ayah, updatedAt, finished, finishedBefore, hidden }, surah) =>
      parseSurahNumber(surah) !== null && isAyah(ayah) && isTime(updatedAt)
        ? {
            ayah,
            finished: finished === true,
            finishedBefore: finishedBefore === true,
            hidden: hidden === true,
            updatedAt,
          }
        : null
  );

/** The place in every surah pondered, most recent first. */
function surahPlaces(): (SurahPlace & { surah: number })[] {
  const local = readSurahPlaces();
  return Object.entries(readSurahTadabbur())
    .map(([key, saved]) => {
      const surah = Number(key);
      const place = local[key];
      if (place && place.updatedAt >= saved.updatedAt) {
        return { ...place, surah };
      }
      return {
        ...saved,
        finished: saved.ayah >= (ayahCount(surah) ?? MAX_AYAH),
        finishedBefore: false,
        hidden: false,
        surah,
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Record pondering an ayah of a surah: moving to it, or writing on it. The
 * account keeps the furthest ayah (never regresses), this device the last one.
 */
export function recordSurahTadabbur(
  surah: number,
  ayah: number,
  finished = false
): void {
  const map = readSurahTadabbur();
  const prev = map[String(surah)];
  const place = surahPlaces().find((p) => p.surah === surah);
  const finishedBefore =
    place !== undefined && (place.finished || place.finishedBefore);
  const updatedAt = timeAfter(prev?.updatedAt);
  map[String(surah)] = {
    ayah: prev ? Math.max(prev.ayah, ayah) : ayah,
    updatedAt,
  };
  if (safeSet(SURAH_TADABBUR_KEY, map)) {
    markProgressDirty();
    safeSet(SURAH_PLACES_KEY, {
      ...readSurahPlaces(),
      [surah]: { ayah, finished, finishedBefore, hidden: false, updatedAt },
    });
  }
}

/** The ayah to carry on from in a surah, unless it is finished. */
export function surahResumeAyah(surah: number): number | null {
  const place = surahPlaces().find((p) => p.surah === surah);
  return place && !place.finished ? place.ayah : null;
}

/** The verse last opened in every surah pondered. */
export const surahVerses = (): Map<number, number> =>
  new Map(surahPlaces().map(({ surah, ayah }) => [surah, ayah]));

/** The unfinished surah most recently pondered, for a "continue" link. */
export function latestSurahTadabbur(): { surah: number; ayah: number } | null {
  const place = surahPlaces().find((p) => !p.finished);
  return place ? { ayah: place.ayah, surah: place.surah } : null;
}

/** How a surah's star is drawn. A surah that isn't in the map is untouched. */
export type SurahMark = "done" | "current" | "started";

/** Every surah pondered: finished ones, the one being pondered now, and the
 *  others begun. Going back through a finished surah keeps it finished. */
export function surahMarks(): Map<number, SurahMark> {
  const marks = new Map<number, SurahMark>();
  let currentFound = false;
  for (const { surah, finished, finishedBefore } of surahPlaces()) {
    if (finished || finishedBefore) {
      marks.set(surah, "done");
    } else {
      marks.set(surah, currentFound ? "started" : "current");
      currentFound = true;
    }
  }
  return marks;
}

const YOUR_SURAH_DAYS = 30;

/** The surah for Home's "Your surah" card: none after 30 days away, or once
 *  it was put aside with "Not now". */
export function yourSurah(): { surah: number; ayah: number } | null {
  const place = surahPlaces().find((p) => !p.finished);
  const oldest = Date.now() - YOUR_SURAH_DAYS * 24 * 60 * 60 * 1000;
  return place && !place.hidden && place.updatedAt >= oldest
    ? { ayah: place.ayah, surah: place.surah }
    : null;
}

/** "Not now": keep a surah off Home until it is pondered again. */
export function putSurahAside(surah: number): void {
  const found = surahPlaces().find((p) => p.surah === surah);
  if (found) {
    const { ayah, finished, finishedBefore, updatedAt } = found;
    safeSet(SURAH_PLACES_KEY, {
      ...readSurahPlaces(),
      [surah]: { ayah, finished, finishedBefore, hidden: true, updatedAt },
    });
  }
}

const LAST_READ_KEY = "mindfulverse.lastRead.v1";

export interface LastRead {
  surah: number;
  ayah: number;
  at: number; // epoch ms
}

export function recordLastRead(surah: number, ayah: number): void {
  const prev = getLastRead();
  if (prev?.surah === surah && prev.ayah === ayah) {
    return; // same place: nothing to write or sync
  }
  const next: LastRead = { at: timeAfter(prev?.at), ayah, surah };
  if (safeSet(LAST_READ_KEY, next)) {
    markProgressDirty();
  }
}

export function parseLastRead(raw: unknown): LastRead | null {
  const { at, ayah, surah } = (raw ?? {}) as Record<string, unknown>;
  const surahNumber = parseSurahNumber(surah);
  return surahNumber !== null && isAyah(ayah)
    ? { at: isTime(at) ? at : 0, ayah, surah: surahNumber }
    : null;
}

export function getLastRead(): LastRead | null {
  return parseLastRead(readJson(LAST_READ_KEY));
}

/** How every "carry on reading" link reads: "Continue Al-Baqarah, verse 254".
 *  Without the surah list yet, the surah's number stands in for its name. */
export function continueReading(
  lastRead: { surah: number; ayah: number },
  name: string | undefined
): string {
  return `Continue ${name ?? `Surah ${lastRead.surah}`}, verse ${lastRead.ayah}`;
}

export function recordSessionComplete(id: string): void {
  const map = readSessions();
  map[id] = { ...(map[id] ?? { step: 0 }), completedAt: Date.now() };
  if (writeSessions(map)) {
    markProgressDirty();
  }
}

export function getLocalProgress(): LocalProgress {
  return {
    khatm: readKhatm(),
    lastRead: getLastRead(),
    sessionProgress: readSessions(),
    surahTadabbur: readSurahTadabbur(),
    visits: readVisits(),
  };
}

/** Sync engine writes merged state back; never marks dirty. */
export function replaceLocalProgress(p: LocalProgress): void {
  safeSet(VISITS_KEY, p.visits);
  safeSet(SESSIONS_KEY, p.sessionProgress);
  safeSet(SURAH_TADABBUR_KEY, p.surahTadabbur);
  if (p.lastRead) {
    safeSet(LAST_READ_KEY, p.lastRead);
  }
  if (p.khatm) {
    replaceKhatm(p.khatm);
  }
}

/** Wipe every progress key on this device (account-switch "start fresh"). */
export function clearLocalProgress(): void {
  for (const key of [
    VISITS_KEY,
    SESSIONS_KEY,
    SURAH_TADABBUR_KEY,
    SURAH_PLACES_KEY,
    LAST_READ_KEY,
    KHATM_KEY,
  ]) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* storage blocked */
    }
  }
}
