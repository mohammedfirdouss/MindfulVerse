// The Khatm plan: finish the Qur'an in 30 days (a juz a day) or 7 days (a
// manzil a day), following the calendar. Day 1 is the chosen start day and
// day N is part N. A part is done only when the reader taps Done; missed parts
// simply wait. Saved on the device and synced with an account as part of
// progress.
import { localDay, timeAfter } from "./installId";
import { markProgressDirty } from "./syncFlags";

export const KHATM_DAYS = 30;
export const MANZIL_DAYS = 7;
export type KhatmLength = typeof KHATM_DAYS | typeof MANZIL_DAYS;

/** The surah each manzil begins with. A manzil is whole surahs, so manzil N
 *  runs to the surah before the next one (QUL quran-metadata-manzil). */
export const MANZIL_FIRST_SURAH = [1, 5, 10, 17, 26, 37, 50] as const;
const LAST_SURAH = 114;
export const KHATM_KEY = "mindfulverse.khatm.v1";
const DAY_MS = 86_400_000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/u;

export interface JuzMark {
  done: boolean;
  /** When this juz last changed (epoch ms); the later change wins on sync. */
  at: number;
}

export interface KhatmPlan {
  id: string;
  /** 7 for a manzil a day. Missing on 30-day plans, including older ones. */
  days?: typeof MANZIL_DAYS;
  /** Day 1, as the device's local "YYYY-MM-DD". */
  startDay: string;
  createdAt: number;
  juz: Record<string, JuzMark>;
  /** Set when the reader ends the plan. */
  endedAt?: number;
}

/** "YYYY-MM-DD" as a whole day number, free of time zones and clock changes. */
function dayNumber(day: string): number {
  const [y = Number.NaN, m = Number.NaN, d] = day.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** A real calendar day as "YYYY-MM-DD". Never throws. */
export function validDay(day: unknown): day is string {
  return (
    typeof day === "string" &&
    DAY_RE.test(day) &&
    new Date(dayNumber(day) * DAY_MS).toISOString().startsWith(day)
  );
}

const inRange = (n: number, max: number = KHATM_DAYS) =>
  Number.isInteger(n) && n >= 1 && n <= max;

// Older app versions drop fields they don't know, so a 7-day plan's id says
// so too, and the plan stays 7 days after one of them syncs it.
const MANZIL_ID = "7d-";

/** How many days, and parts, the plan has. */
export const planLength = (plan: KhatmPlan): KhatmLength =>
  plan.days === MANZIL_DAYS || plan.id.startsWith(MANZIL_ID)
    ? MANZIL_DAYS
    : KHATM_DAYS;

export const isManzilPlan = (plan: KhatmPlan): boolean =>
  planLength(plan) === MANZIL_DAYS;

/** "juz" or "manzil", for lines like "Today: juz 4". */
export const partWord = (plan: KhatmPlan): string =>
  isManzilPlan(plan) ? "manzil" : "juz";

/** "Juz 4" or "Manzil 4". */
export function partName(plan: KhatmPlan, n: number): string {
  const word = partWord(plan);
  return `${word[0]?.toUpperCase()}${word.slice(1)} ${n}`;
}

/** The first and last surah of manzil `n`, or null outside 1 to 7. */
export function manzilSurahs(
  n: number
): { first: number; last: number } | null {
  if (!inRange(n, MANZIL_DAYS)) {
    return null;
  }
  const first = MANZIL_FIRST_SURAH[n - 1] as number;
  const next = MANZIL_FIRST_SURAH[n];
  return { first, last: next === undefined ? LAST_SURAH : next - 1 };
}

export function today(): string {
  return localDay(new Date());
}

export function startPlan(
  startDay: string,
  now: number = Date.now(),
  length: KhatmLength = KHATM_DAYS
): KhatmPlan {
  return length === MANZIL_DAYS
    ? {
        createdAt: now,
        days: MANZIL_DAYS,
        id: `${MANZIL_ID}${now}`,
        juz: {},
        startDay,
      }
    : { createdAt: now, id: String(now), juz: {}, startDay };
}

/** The plan's day for `day`: 1 on the start day, 0 before it, past the last
 *  day after. */
export function planDay(plan: KhatmPlan, day: string): number {
  const diff = dayNumber(day) - dayNumber(plan.startDay);
  return diff < 0 ? 0 : diff + 1;
}

export const isDone = (plan: KhatmPlan, n: number): boolean =>
  plan.juz[String(n)]?.done === true;

export function doneCount(plan: KhatmPlan): number {
  let count = 0;
  for (let n = 1; n <= planLength(plan); n += 1) {
    if (isDone(plan, n)) {
      count += 1;
    }
  }
  return count;
}

export const isFinished = (plan: KhatmPlan): boolean =>
  doneCount(plan) === planLength(plan);

/** Today's part, or null before the start and after the last day. */
export function todayJuz(plan: KhatmPlan, day: string): number | null {
  const d = planDay(plan, day);
  return d >= 1 && d <= planLength(plan) ? d : null;
}

/** Parts from earlier days not yet done, the most recent first. Today's part
 *  is not among them. After the last day, every undone part waits. */
export function waitingJuz(plan: KhatmPlan, day: string): number[] {
  const upTo = Math.min(planDay(plan, day) - 1, planLength(plan));
  const out: number[] = [];
  for (let n = upTo; n >= 1; n -= 1) {
    if (!isDone(plan, n)) {
      out.push(n);
    }
  }
  return out;
}

export function setDone(
  plan: KhatmPlan,
  n: number,
  done: boolean,
  now: number = Date.now()
): KhatmPlan {
  if (!inRange(n, planLength(plan))) {
    return plan;
  }
  return {
    ...plan,
    juz: {
      ...plan.juz,
      [String(n)]: { at: timeAfter(plan.juz[String(n)]?.at, now), done },
    },
  };
}

/** Two devices' plans as one: a newer plan replaces an older one; within the
 *  same plan each juz keeps its latest change (done wins a tie, so the order
 *  devices sync in never matters), and an end is kept. */
export function mergeKhatm(
  a: KhatmPlan | null,
  b: KhatmPlan | null
): KhatmPlan | null {
  if (!a || !b) {
    return a ?? b;
  }
  if (a.id !== b.id) {
    if (a.createdAt !== b.createdAt) {
      return a.createdAt > b.createdAt ? a : b;
    }
    return a.id > b.id ? a : b;
  }
  const juz: Record<string, JuzMark> = { ...a.juz };
  for (const [key, mark] of Object.entries(b.juz)) {
    const mine = juz[key];
    if (!mine || mark.at > mine.at || (mark.at === mine.at && mark.done)) {
      juz[key] = mark;
    }
  }
  const ends = [a.endedAt, b.endedAt].filter(
    (x): x is number => typeof x === "number"
  );
  return {
    ...a,
    ...(b.days === MANZIL_DAYS ? { days: MANZIL_DAYS } : {}),
    juz,
    ...(ends.length > 0 ? { endedAt: Math.max(...ends) } : {}),
  };
}

/** A stored plan, or null for anything that isn't one. */
export function parseKhatm(raw: unknown): KhatmPlan | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const o = raw as Record<string, unknown>;
  if (
    typeof o.id !== "string" ||
    !validDay(o.startDay) ||
    typeof o.createdAt !== "number" ||
    !o.juz ||
    typeof o.juz !== "object"
  ) {
    return null;
  }
  const max =
    o.days === MANZIL_DAYS || o.id.startsWith(MANZIL_ID)
      ? MANZIL_DAYS
      : KHATM_DAYS;
  const juz: Record<string, JuzMark> = {};
  for (const [key, mark] of Object.entries(o.juz as Record<string, unknown>)) {
    const m = mark as Partial<JuzMark> | null;
    if (
      inRange(Number(key), max) &&
      m &&
      typeof m.done === "boolean" &&
      typeof m.at === "number"
    ) {
      juz[key] = { at: m.at, done: m.done };
    }
  }
  return {
    createdAt: o.createdAt,
    id: o.id,
    juz,
    startDay: o.startDay,
    ...(max === MANZIL_DAYS ? { days: MANZIL_DAYS } : {}),
    ...(typeof o.endedAt === "number" ? { endedAt: o.endedAt } : {}),
  };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "Mon 8 Feb" for "2027-02-08", or "Mon 8 Feb 2027" when `now` (a
 *  "YYYY-MM-DD", today by default) is in another year. */
export function shortDate(day: string, now: string = today()): string {
  const [y = Number.NaN, m = Number.NaN, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const date = `${WEEKDAYS[weekday]} ${d} ${MONTHS[m - 1]}`;
  return now.startsWith(`${y}-`) ? date : `${date} ${y}`;
}

export function formatStartNote(
  startDay: string,
  now: string = today()
): string {
  return `Your Khatm plan starts on ${shortDate(startDay, now)}.`;
}

const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi' al-Awwal",
  "Rabi' al-Akhir",
  "Jumada al-Ula",
  "Jumada al-Akhirah",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhu al-Qa'dah",
  "Dhu al-Hijjah",
];
const RAMADAN = 9;

export const HIJRI_NOTE = "Islamic dates may differ by a day where you live.";

let umalqura: Intl.DateTimeFormat | null | undefined;

/** Umm al-Qura dates from the device's Intl, or null where it has none. */
function umalquraFormat(): Intl.DateTimeFormat | null {
  if (umalqura === undefined) {
    try {
      const f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
        calendar: "islamic-umalqura",
        day: "numeric",
        month: "numeric",
        numberingSystem: "latn",
        timeZone: "UTC",
        year: "numeric",
      });
      umalqura = f.resolvedOptions().calendar === "islamic-umalqura" ? f : null;
    } catch {
      umalqura = null;
    }
  }
  return umalqura;
}

export interface HijriDay {
  day: number;
  /** 1 for Muharram, 9 for Ramadan. */
  month: number;
  year: number;
}

/** A "YYYY-MM-DD" by Umm al-Qura, or null where the device can't tell. */
export function hijriParts(day: string): HijriDay | null {
  const format = umalquraFormat();
  const [y = Number.NaN, m = Number.NaN, d] = day.split("-").map(Number);
  if (!format) {
    return null;
  }
  try {
    const parts = format.formatToParts(new Date(Date.UTC(y, m - 1, d)));
    const part = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value);
    const [hd, hm, hy] = [part("day"), part("month"), part("year")];
    const known =
      Number.isInteger(hd) &&
      Number.isInteger(hy) &&
      HIJRI_MONTHS[hm - 1] !== undefined;
    return known ? { day: hd, month: hm, year: hy } : null;
  } catch {
    return null;
  }
}

/** Whether `day` is 1 Ramadan by Umm al-Qura; false where the device can't
 *  tell. */
export function isRamadanStart(day: string): boolean {
  const h = hijriParts(day);
  return h !== null && h.month === RAMADAN && h.day === 1;
}

/** "20 Sha'ban 1447" for a "YYYY-MM-DD" by Umm al-Qura, or "Start of
 *  Ramadan, 1 Ramadan 1448" on its first day. Null where the device can't
 *  tell, so the line is left out. */
export function hijriDate(day: string): string | null {
  const h = hijriParts(day);
  if (!h) {
    return null;
  }
  const date = `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year}`;
  return h.month === RAMADAN && h.day === 1
    ? `Start of Ramadan, ${date}`
    : date;
}

/** Whether `day` falls in Ramadan by Umm al-Qura. */
export function inRamadan(day: string): boolean {
  return hijriParts(day)?.month === RAMADAN;
}

// Saved on the device

/** The stored plan, ended or not (sync needs ended ones too). */
export function readKhatm(): KhatmPlan | null {
  try {
    const raw = localStorage.getItem(KHATM_KEY);
    return raw ? parseKhatm(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** The plan to show: none when there isn't one or it was ended. */
export function getKhatm(): KhatmPlan | null {
  const plan = readKhatm();
  return plan && plan.endedAt === undefined ? plan : null;
}

/** Sync writes merged state back with this; it never marks dirty. */
export function replaceKhatm(plan: KhatmPlan | null): void {
  try {
    if (plan) {
      localStorage.setItem(KHATM_KEY, JSON.stringify(plan));
    } else {
      localStorage.removeItem(KHATM_KEY);
    }
  } catch {
    /* storage full or blocked */
  }
}

function save(plan: KhatmPlan): KhatmPlan {
  replaceKhatm(plan);
  markProgressDirty();
  return plan;
}

export function startKhatm(
  startDay: string = today(),
  length: KhatmLength = KHATM_DAYS
): KhatmPlan {
  return save(
    startPlan(
      validDay(startDay) ? startDay : today(),
      timeAfter(readKhatm()?.createdAt),
      length
    )
  );
}

export function markJuz(n: number, done: boolean): KhatmPlan | null {
  const plan = getKhatm();
  return plan ? save(setDone(plan, n, done)) : null;
}

/** Ending keeps a marker (so other devices end it too) and hides the plan. */
export function endKhatm(): void {
  const plan = getKhatm();
  if (plan) {
    save({ ...plan, endedAt: Date.now() });
  }
}
