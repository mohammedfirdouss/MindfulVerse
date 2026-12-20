// Pure helpers for the Khatm screens: stepping the start day, where a juz
// or manzil begins, and the card's lines. The plan's rules live in core (khatm.ts).
import {
  doneCount,
  formatStartNote,
  isDone,
  isFinished,
  KHATM_DAYS,
  manzilSurahs,
  partName,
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

/** A plan's parts, 1 to `length`, in rows of `perRow`. */
export function partRows(length: number, perRow: number): number[][] {
  const all = Array.from({ length }, (_, i) => i + 1);
  return Array.from({ length: Math.ceil(length / perRow) }, (_, r) =>
    all.slice(r * perRow, (r + 1) * perRow)
  );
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

export type PartState = "done" | "today" | "late" | "todo";

/** How part `n` looks on `day`. Late: its day has passed and it isn't done. */
export function partState(plan: KhatmPlan, n: number, day: string): PartState {
  if (isDone(plan, n)) {
    return "done";
  }
  const current = planDay(plan, day);
  if (n === current) {
    return "today";
  }
  return n < current ? "late" : "todo";
}

/** "juz" or "manzils", after a number. */
const partsWord = (plan: KhatmPlan): string =>
  partWord(plan) === "manzil" ? "manzils" : "juz";

const MAX_NAMED = 3;

/** "Juz 9 is still waiting.", "Juz 8 and 9 are still waiting.", or a count
 *  when there are many. Null when nothing waits. */
function waitingLine(plan: KhatmPlan, waiting: number[]): string | null {
  const parts = [...waiting].sort((a, b) => a - b);
  const [first] = parts;
  if (first === undefined) {
    return null;
  }
  if (parts.length === 1) {
    return `${partName(plan, first)} is still waiting.`;
  }
  if (parts.length > MAX_NAMED) {
    return `${parts.length} ${partsWord(plan)} are still waiting.`;
  }
  const named = [partName(plan, first), ...parts.slice(1, -1)].join(", ");
  return `${named} and ${parts.at(-1)} are still waiting.`;
}

/** The running plan's heading and the line under it. */
export function planSummary(
  plan: KhatmPlan,
  day: string
): { title: string; line: string } {
  const length = planLength(plan);
  const word = partWord(plan);
  const done = doneCount(plan);
  const doneLine = done > 0 ? `${done} done.` : null;
  const join = (...lines: (string | null)[]) => lines.filter(Boolean).join(" ");
  const state = cardState(plan, day);
  if (state.kind === "finished") {
    return {
      line: `All ${length} ${partsWord(plan)} are done.`,
      title: "You’ve completed the Qur’an. May Allah accept it.",
    };
  }
  if (state.kind !== "active") {
    return {
      line: join(formatStartNote(plan.startDay, day), doneLine),
      title: `${length} days, a ${word} a day`,
    };
  }
  if (state.day > length) {
    return {
      line: join(doneLine, "Read the rest at your own pace."),
      title: `Your ${length} days are over`,
    };
  }
  return {
    line:
      join(doneLine, waitingLine(plan, state.waiting)) ||
      `Start with ${word} ${state.day} today.`,
    title: `Day ${state.day} of ${length}`,
  };
}

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "Sunday 20 December", with the year when it isn't this one. */
function longDate(day: string, today: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const date = `${WEEKDAYS[weekday]} ${d} ${MONTHS[m - 1]}`;
  return today.startsWith(`${y}-`) ? date : `${date} ${y}`;
}

/** "Starts today, Sunday 20 December", for the day picked on the start form. */
export function startLine(startDay: string, today: string): string {
  const date = longDate(startDay, today);
  if (startDay === today) {
    return `Starts today, ${date}`;
  }
  if (startDay === addDays(today, 1)) {
    return `Starts tomorrow, ${date}`;
  }
  return startDay < today ? `Started on ${date}` : `Starts on ${date}`;
}
