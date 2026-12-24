// Khatm circles: read the whole Qur'an together this Ramadan, a juz a day for
// 30 days from the circle's start day. The day is worked out here, on the
// device, from its own local date, so day 4 is day 4 wherever a member lives.
// Every juz stays open at any time: a missed day waits, and nothing is ever
// locked. Members tick each juz they've read, and everyone sees only how many
// have read each one and how many have finished; any count below 2 is sent as
// 0 by the server (migrations/20270105100000_khatm-circles.sql) and hidden
// here too, so no one is singled out. Until that migration is live the server
// calls resolve to null or false, and the apps offer no khatm circle at all.
import { isCircleCode, isCircleJoined, isKhatmCircle } from "./circles";
import type { Circle, KhatmCircle } from "./circles";
import { getInstallId, localDay } from "./installId";
import { inRamadan, isRamadanStart, shortDate } from "./khatm";
import { backend } from "./sync/backend";

export const KHATM_CIRCLE_DAYS = 30;
/** 1 Ramadan 1448 by Umm al-Qura, for a device whose Intl has no Islamic
 *  calendar. */
export const RAMADAN_1448 = "2027-02-08";
/** The day Ramadan may end on: a 29-day month ends after this one. */
const LAST_NIGHT_DAY = 29;
/** How far ahead to look for the next 1 Ramadan; a year has 354 or 355. */
const LOOK_AHEAD_DAYS = 400;
/** How far back to look for this Ramadan's first day. */
const LOOK_BACK_DAYS = 31;
const MIN_SHOWN = 2;
const DAY_MS = 86_400_000;

// ---- Copy ----

export const KHATM_CIRCLE_INTRO =
  "Read the whole Qur’an together this Ramadan.";
export const KHATM_PLAN_LINE = "A juz a day for 30 days.";
export const KHATM_WAITS_LINE = "Missed a day? It waits for you.";
export const KHATM_PRIVACY_LINE =
  "Only counts are shared. Your reflections stay private.";
export const LAST_NIGHT_LINE = "Ramadan may end tonight. Juz 30 is open too.";
/** The circle form's two kinds. */
export const SURAH_KIND_LABEL = "A surah, a portion a week";
export const KHATM_KIND_LABEL = "The whole Qur’an in Ramadan";
export const FOLLOW_KHATM_LABEL = "Follow it on your own Khatm page";

// ---- Days ----

function dayNumber(day: string): number {
  const [y = Number.NaN, m = Number.NaN, d] = day.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** "YYYY-MM-DD" moved by whole days. */
export function addDays(day: string, delta: number): string {
  return new Date((dayNumber(day) + delta) * DAY_MS).toISOString().slice(0, 10);
}

/** Today on this device, as "YYYY-MM-DD". */
export function khatmToday(now: Date = new Date()): string {
  return localDay(now);
}

/** The circle's day on `today`: 1 on the start day, 0 or less before it,
 *  past 30 after. */
export function khatmDay(startDay: string, today: string): number {
  return dayNumber(today) - dayNumber(startDay) + 1;
}

/** Today's juz, or null before the start and after day 30. */
export function todayJuz(startDay: string, today: string): number | null {
  const day = khatmDay(startDay, today);
  return day >= 1 && day <= KHATM_CIRCLE_DAYS ? day : null;
}

/** Whether the 30 days are over, when only the totals are shown. */
export const khatmOver = (startDay: string, today: string): boolean =>
  khatmDay(startDay, today) > KHATM_CIRCLE_DAYS;

/** The start a new khatm circle offers: 1 Ramadan by Umm al-Qura, this one
 *  while it lasts, else the next. Where the device has no Islamic calendar,
 *  1 Ramadan 1448 until it has passed, then today. */
export function defaultKhatmStart(today: string): string {
  if (inRamadan(today)) {
    for (let back = 0; back <= LOOK_BACK_DAYS; back += 1) {
      const day = addDays(today, -back);
      if (isRamadanStart(day)) {
        return day;
      }
    }
  }
  for (let ahead = 0; ahead <= LOOK_AHEAD_DAYS; ahead += 1) {
    const day = addDays(today, ahead);
    if (isRamadanStart(day)) {
      return day;
    }
  }
  return today <= RAMADAN_1448 ? RAMADAN_1448 : today;
}

export interface StartRange {
  earliest: string;
  latest: string;
}

/** A start can move a day earlier or later than 1 Ramadan, for where the
 *  moon is sighted a day apart. `current`, an existing circle's start, always
 *  stays in range. */
export function startRange(base: string, current: string = base): StartRange {
  const earliest = addDays(base, -1);
  const latest = addDays(base, 1);
  return {
    earliest: current < earliest ? current : earliest,
    latest: current > latest ? current : latest,
  };
}

/** The 1 Ramadan an existing circle's start sits beside. */
export const startBaseFor = (startDay: string): string =>
  defaultKhatmStart(addDays(startDay, -2));

/** `day` moved by `delta` days, kept within `range`. */
export function stepStart(
  day: string,
  delta: number,
  range: StartRange
): string {
  const next = addDays(day, delta);
  if (next < range.earliest) {
    return range.earliest;
  }
  return next > range.latest ? range.latest : next;
}

/** The joined khatm circle Home can lead with: the first one whose 30 days
 *  aren't over. */
export function khatmLeadCircle(
  joined: Circle[],
  today: string
): KhatmCircle | null {
  for (const c of joined) {
    if (isKhatmCircle(c) && !khatmOver(c.startDay, today)) {
      return c;
    }
  }
  return null;
}

/** Whether a khatm circle's days have begun. */
export const khatmRunning = (circle: KhatmCircle, today: string): boolean =>
  khatmDay(circle.startDay, today) >= 1;

/** The circle Home's lead and its count line are about: a joined khatm
 *  circle while its 30 days run, else the circle Home leads with. */
export function homeCircle(
  primary: Circle | null,
  joined: Circle[],
  today: string
): Circle | null {
  const khatm = khatmLeadCircle(joined, today);
  return khatm && khatmRunning(khatm, today)
    ? khatm
    : homeJoined(primary, joined, today);
}

/** The joined circle Home treats as "your circle". A khatm circle whose 30
 *  days are over steps aside for the first surah circle joined, if any. */
export function homeJoined(
  primary: Circle | null,
  joined: Circle[],
  today: string
): Circle | null {
  if (
    primary &&
    isKhatmCircle(primary) &&
    khatmDay(primary.startDay, today) > KHATM_CIRCLE_DAYS
  ) {
    return joined.find((c) => !isKhatmCircle(c)) ?? null;
  }
  return primary;
}

// ---- Lines ----

/** "Day 4 of 30. Today: juz 4.", "Starts on Mon 8 Feb." before the start, and
 *  null after day 30, when only the totals are shown. */
export function khatmDayLine(startDay: string, today: string): string | null {
  const day = khatmDay(startDay, today);
  if (day < 1) {
    return `Starts on ${shortDate(startDay, today)}.`;
  }
  if (day > KHATM_CIRCLE_DAYS) {
    return null;
  }
  return `Day ${day} of ${KHATM_CIRCLE_DAYS}. Today: juz ${day}.`;
}

/** On day 29 only, the gentle note that the month may end tonight. */
export function lastNightLine(startDay: string, today: string): string | null {
  return khatmDay(startDay, today) === LAST_NIGHT_DAY ? LAST_NIGHT_LINE : null;
}

/** "Starts on Mon 8 Feb 2027", "Starts today, Mon 8 Feb" or "Started on Mon
 *  8 Feb", for the invite and the circle. */
export function startDateLine(startDay: string, today: string): string {
  const date = shortDate(startDay, today);
  const day = khatmDay(startDay, today);
  if (day === 1) {
    return `Starts today, ${date}`;
  }
  return day < 1 ? `Starts on ${date}` : `Started on ${date}`;
}

/** The tick's label; it stays the same ticked or not. */
export const juzTickLabel = (juz: number): string => `I’ve read juz ${juz}`;

/** "Read juz 4", the reader link. */
export const readJuzLabel = (juz: number): string => `Read juz ${juz}`;

/** The juz reader. */
export const juzReadPath = (juz: number): string => `/read/juz/${juz}`;

/** The reader's own Khatm page, set to start on the circle's day. */
export const followKhatmPath = (
  circle: Pick<KhatmCircle, "startDay">
): string => `/khatm?start=${circle.startDay}`;

/** The message sent with the circle's link, link last so chat apps preview
 *  it. */
export const khatmInviteMessage = (name: string, url: string): string =>
  `Read the whole Qur’an together this Ramadan with “${name}” on MindfulVerse.\n${url}`;

// ---- Counts ----

export interface JuzCounts {
  /** How many have read each juz, juz 1 first; 0 below 2. */
  counts: number[];
  /** Which juz this device has ticked, juz 1 first. */
  mine: boolean[];
  /** How many have ticked all 30; 0 below 2. */
  finished: number;
}

/** A count to show, or 0 for one that would single someone out. */
const shown = (n: unknown): number => {
  const value = Number(n);
  return Number.isInteger(value) && value >= MIN_SHOWN ? value : 0;
};

/** The one row both functions return, or null for anything else (no row for
 *  a code that isn't a khatm circle, or an older server's error body). */
export function juzCountsFromRows(data: unknown): JuzCounts | null {
  const row = (Array.isArray(data) ? data[0] : data) as Record<
    string,
    unknown
  > | null;
  if (!row || typeof row !== "object") {
    return null;
  }
  const { counts, mine } = row;
  if (
    !Array.isArray(counts) ||
    !Array.isArray(mine) ||
    counts.length !== KHATM_CIRCLE_DAYS ||
    mine.length !== KHATM_CIRCLE_DAYS
  ) {
    return null;
  }
  return {
    counts: counts.map(shown),
    finished: shown(row.finished),
    mine: mine.map((m) => m === true),
  };
}

/** "5 have read juz 4." Only a number, never who; null below 2. */
export function juzCountLine(
  counts: JuzCounts | null,
  juz: number
): string | null {
  const n = counts?.counts[juz - 1] ?? 0;
  return n >= MIN_SHOWN ? `${n} have read juz ${juz}.` : null;
}

/** "3 have finished the Qur’an." Null below 2. */
export function finishedLine(counts: JuzCounts | null): string | null {
  const n = counts?.finished ?? 0;
  return n >= MIN_SHOWN ? `${n} have finished the Qur’an.` : null;
}

export type JuzStarState = "done" | "done-today" | "today" | "late" | "todo";

/** How juz `n`'s star looks on the circle's `day`: lit once ticked, gold for
 *  today and for a missed day that still waits. */
export function juzStarState(
  n: number,
  day: number,
  counts: JuzCounts | null
): JuzStarState {
  const mine = counts?.mine[n - 1] === true;
  if (n === day) {
    return mine ? "done-today" : "today";
  }
  if (mine) {
    return "done";
  }
  return n < day ? "late" : "todo";
}

// ---- Server ----

interface ApiResponse<T> {
  data: T | null;
  error: unknown;
}

export type KhatmCall = (
  fn: "circle_juz_counts" | "circle_mark_juz",
  args: Record<string, string | number | boolean | null>
) => Promise<ApiResponse<unknown>>;

const callServer: KhatmCall = async (fn, args) => {
  const db = await backend.database();
  return await db.rpc(fn, args);
};

/** How many have read each juz, and which this device has. Null on any
 *  error, which includes a server without khatm circles. */
export async function fetchJuzCounts(
  code: string,
  call: KhatmCall = callServer
): Promise<JuzCounts | null> {
  if (!isCircleCode(code)) {
    return null;
  }
  try {
    const { data, error } = await call("circle_juz_counts", {
      p_code: code,
      p_install_id: getInstallId(),
    });
    return error ? null : juzCountsFromRows(data);
  } catch {
    return null;
  }
}

/** Ticks or unticks juz `juz` for this device, in a circle joined here. The
 *  server answers with the counts as they stand. Null on any error; never
 *  rejects. */
export async function markCircleJuz(
  circle: Pick<KhatmCircle, "code">,
  juz: number,
  read: boolean,
  call: KhatmCall = callServer
): Promise<JuzCounts | null> {
  if (
    !isCircleCode(circle.code) ||
    !Number.isInteger(juz) ||
    juz < 1 ||
    juz > KHATM_CIRCLE_DAYS ||
    !isCircleJoined(circle.code)
  ) {
    return null;
  }
  try {
    const { data, error } = await call("circle_mark_juz", {
      p_code: circle.code,
      p_install_id: getInstallId(),
      p_juz: juz,
      p_read: read,
    });
    return error ? null : juzCountsFromRows(data);
  } catch {
    return null;
  }
}

// A code no circle can be asked about without harm: the answer is no row.
const PROBE_CODE = "aaaaaa";
let ready = false;

/** Whether the server has khatm circles, so the form can offer one. Asked
 *  once it answers yes; a no (an older server, or offline) is asked again
 *  next time. Never rejects. */
export async function khatmCirclesReady(
  call: KhatmCall = callServer
): Promise<boolean> {
  if (ready) {
    return true;
  }
  try {
    const { data, error } = await call("circle_juz_counts", {
      p_code: PROBE_CODE,
      p_install_id: null,
    });
    ready = !error && Array.isArray(data);
    return ready;
  } catch {
    return false;
  }
}

/** Forgets the answer above; for tests. */
export function resetKhatmCirclesReady(): void {
  ready = false;
}
