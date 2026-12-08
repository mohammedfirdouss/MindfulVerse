// The Khatm plan: finish the Qur'an in 30 days, a juz a day, following the
// calendar. Day 1 is the chosen start day and day N is juz N. A juz is done
// only when the reader taps Done; missed juz simply wait. Saved on the device
// and synced with an account as part of progress.
import { localDay } from "./installId";
import { markProgressDirty } from "./syncFlags";

export const KHATM_DAYS = 30;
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

const inRange = (n: number) => Number.isInteger(n) && n >= 1 && n <= KHATM_DAYS;

export function today(): string {
  return localDay(new Date());
}

export function startPlan(
  startDay: string,
  now: number = Date.now()
): KhatmPlan {
  return { createdAt: now, id: String(now), juz: {}, startDay };
}

/** The plan's day for `day`: 1 on the start day, 0 before it, past 30 after. */
export function planDay(plan: KhatmPlan, day: string): number {
  const diff = dayNumber(day) - dayNumber(plan.startDay);
  return diff < 0 ? 0 : diff + 1;
}

export const isDone = (plan: KhatmPlan, n: number): boolean =>
  plan.juz[String(n)]?.done === true;

export function doneCount(plan: KhatmPlan): number {
  let count = 0;
  for (let n = 1; n <= KHATM_DAYS; n += 1) {
    if (isDone(plan, n)) {
      count += 1;
    }
  }
  return count;
}

export const isFinished = (plan: KhatmPlan): boolean =>
  doneCount(plan) === KHATM_DAYS;

/** Today's juz, or null before the start and after day 30. */
export function todayJuz(plan: KhatmPlan, day: string): number | null {
  const d = planDay(plan, day);
  return d >= 1 && d <= KHATM_DAYS ? d : null;
}

/** Juz from earlier days not yet done, the most recent first. Today's juz is
 *  not among them. After day 30, every undone juz waits. */
export function waitingJuz(plan: KhatmPlan, day: string): number[] {
  const upTo = Math.min(planDay(plan, day) - 1, KHATM_DAYS);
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
  if (!inRange(n)) {
    return plan;
  }
  return { ...plan, juz: { ...plan.juz, [String(n)]: { at: now, done } } };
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
    return a.createdAt >= b.createdAt ? a : b;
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
  const juz: Record<string, JuzMark> = {};
  for (const [key, mark] of Object.entries(o.juz as Record<string, unknown>)) {
    const m = mark as Partial<JuzMark> | null;
    if (
      inRange(Number(key)) &&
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

/** "Mon 8 Feb" for "2027-02-08". */
export function shortDate(day: string): string {
  const [y = Number.NaN, m = Number.NaN, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAYS[weekday]} ${d} ${MONTHS[m - 1]}`;
}

export function formatStartNote(startDay: string): string {
  return `Your Khatm plan starts on ${shortDate(startDay)}.`;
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

export function startKhatm(startDay: string = today()): KhatmPlan {
  return save(startPlan(validDay(startDay) ? startDay : today()));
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
