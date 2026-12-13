// Pure helpers for the Khatm screens: stepping the start day, where a juz
// or manzil begins, and the card's lines. The plan's rules live in core (khatm.ts).
import {
  isDone,
  isFinished,
  KHATM_DAYS,
  manzilSurahs,
  partWord,
  planDay,
  planLength,
  todayJuz,
  waitingJuz,
} from "@mindfulverse/core/khatm";
import type { KhatmLength, KhatmPlan } from "@mindfulverse/core/khatm";
import type { Division } from "@mindfulverse/core/types";

const DAY_MS = 86_400_000;

/** "YYYY-MM-DD" moved by whole days, free of time zones and clock changes. */
export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + delta * DAY_MS);
  const mm = String(t.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(t.getUTCDate()).padStart(2, "0");
  return `${t.getUTCFullYear()}-${mm}-${dd}`;
}

/** A start day can be up to a plan's length less one day back (to catch up on
 *  what you read elsewhere) and up to a year ahead. */
export const MAX_DAYS_AHEAD = 365;

/** The earliest start day: the plan's last day is today. */
export const earliestStart = (
  today: string,
  length: KhatmLength = KHATM_DAYS
): string => addDays(today, -(length - 1));

/** The latest start day, a year from today. */
export const latestStart = (today: string): string =>
  addDays(today, MAX_DAYS_AHEAD);

/** Why "Later" stops at the latest start day. */
export const LATEST_START_NOTE = "A plan can start up to a year ahead.";

export function clampStart(
  day: string,
  today: string,
  length: KhatmLength = KHATM_DAYS
): string {
  const earliest = earliestStart(today, length);
  if (day < earliest) {
    return earliest;
  }
  const latest = latestStart(today);
  return day > latest ? latest : day;
}

/** Where juz `n` begins, from divisions.json, or null when unknown. */
export function juzStart(
  juz: readonly Division[],
  n: number
): { surah: number; ayah: number } | null {
  const first = juz.find((j) => j.n === n)?.first;
  if (!first) {
    return null;
  }
  const [surah, ayah] = first.split(":").map(Number);
  return Number.isInteger(surah) && Number.isInteger(ayah)
    ? { ayah, surah }
    : null;
}

/** "Al-Fatihah to An-Nisa", the surahs manzil `n` covers ("Surah 1 to
 *  Surah 4" until names load), or null outside 1 to 7. */
export function manzilRange(
  n: number,
  names: Map<number, string>
): string | null {
  const range = manzilSurahs(n);
  if (!range) {
    return null;
  }
  const name = (s: number) => names.get(s) ?? `Surah ${s}`;
  return `${name(range.first)} to ${name(range.last)}`;
}

export type CardState =
  | { kind: "none" }
  | { kind: "upcoming"; startDay: string }
  | { kind: "finished" }
  | { kind: "active"; day: number; today: number | null; waiting: number[] };

/** What the Home card shows for a plan on a given day. */
export function cardState(plan: KhatmPlan | null, day: string): CardState {
  if (!plan) {
    return { kind: "none" };
  }
  if (isFinished(plan)) {
    return { kind: "finished" };
  }
  const d = planDay(plan, day);
  if (d === 0) {
    return { kind: "upcoming", startDay: plan.startDay };
  }
  const t = todayJuz(plan, day);
  return {
    day: d,
    kind: "active",
    today: t !== null && !isDone(plan, t) ? t : null,
    waiting: waitingJuz(plan, day),
  };
}

/** "Day 14 of 30. Today: juz 14" (or manzil), or the day line alone after
 *  the last day. */
export function dayLine(
  plan: KhatmPlan,
  day: number,
  today: number | null
): string {
  const length = planLength(plan);
  const word = partWord(plan);
  if (day > length) {
    return `Your ${length} days are over. Read the rest at your own pace.`;
  }
  return today === null
    ? `Day ${day} of ${length}. Today’s ${word} is done.`
    : `Day ${day} of ${length}. Today: ${word} ${today}`;
}
