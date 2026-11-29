// Pure helpers for the Khatm screens: stepping the start day, where a juz
// begins, and the card's lines. The plan's rules live in core (khatm.ts).
import {
  KHATM_DAYS,
  planDay,
  todayJuz,
  waitingJuz,
} from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";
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

/** A start day can be up to 29 days back (to catch up on what you read
 *  elsewhere) and up to a year ahead. */
export const MAX_DAYS_AHEAD = 365;

export function clampStart(day: string, today: string): string {
  // Up to 29 days back, so someone who began on paper can catch up here.
  const earliest = addDays(today, -(KHATM_DAYS - 1));
  if (day < earliest) {
    return earliest;
  }
  const latest = addDays(today, MAX_DAYS_AHEAD);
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
  if (Object.values(plan.juz).filter((j) => j.done).length >= KHATM_DAYS) {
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
    today: t !== null && plan.juz[String(t)]?.done !== true ? t : null,
    waiting: waitingJuz(plan, day),
  };
}

/** "Day 14 of 30. Today: juz 14", or the day line alone after day 30. */
export function dayLine(day: number, today: number | null): string {
  if (day > KHATM_DAYS) {
    return "Your 30 days are over. Read the rest at your own pace.";
  }
  return today === null
    ? `Day ${day} of ${KHATM_DAYS}. Today’s juz is done.`
    : `Day ${day} of ${KHATM_DAYS}. Today: juz ${today}`;
}
