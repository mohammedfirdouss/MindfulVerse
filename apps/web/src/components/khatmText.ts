import {
  doneCount,
  isDone,
  isFinished,
  partName,
  partWord,
  planDay,
  planLength,
  today,
  waitingJuz,
} from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";

export type StarState = "done" | "today" | "done-today" | "late" | "todo";

/** How part `n`'s star looks on `day`. */
export function starState(plan: KhatmPlan, n: number, day: string): StarState {
  const done = isDone(plan, n);
  const current = planDay(plan, day);
  if (n === current && !isFinished(plan)) {
    return done ? "done-today" : "today";
  }
  if (done) {
    return "done";
  }
  return n < current ? "late" : "todo";
}

// More than this many waiting parts are counted, not listed.
const LISTED = 3;

/** "Juz 9 is still waiting.", or "" when nothing waits. */
export function waitingLine(plan: KhatmPlan, day: string): string {
  const waiting = [...waitingJuz(plan, day)].sort((a, b) => a - b);
  const [first, ...rest] = waiting;
  if (first === undefined) {
    return "";
  }
  if (rest.length === 0) {
    return `${partName(plan, first)} is still waiting.`;
  }
  if (waiting.length > LISTED) {
    return `${waiting.length} ${partWord(plan)} are still waiting.`;
  }
  const last = waiting.at(-1);
  const others = waiting.slice(0, -1).join(", ");
  return `${partName(plan, first).split(" ")[0]} ${others} and ${last} are still waiting.`;
}

/** The heading and line above a running plan. */
export function planHeading(
  plan: KhatmPlan,
  day: string
): { title: string; line: string } {
  if (isFinished(plan)) {
    return {
      line: "May Allah accept it.",
      title: "You’ve completed the Qur’an",
    };
  }
  const length = planLength(plan);
  const current = planDay(plan, day);
  const count = doneCount(plan);
  const done = count === 0 ? "None done yet." : `${count} done.`;
  if (current > length) {
    return {
      line: `${done} Read the rest at your own pace.`,
      title: `Your ${length} days are over`,
    };
  }
  return {
    line: `${done} ${waitingLine(plan, day)}`.trim(),
    title: `Day ${current} of ${length}`,
  };
}

/** "Sunday 20 December", with the year when it is not this one. */
export function longDate(day: string, now: string = today()): string {
  const date = new Date(`${day}T00:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
      date
    );
  const text = `${part({ weekday: "long" })} ${part({ day: "numeric", month: "long" })}`;
  return day.slice(0, 4) === now.slice(0, 4)
    ? text
    : `${text} ${day.slice(0, 4)}`;
}

/** "Starts today, Sunday 20 December". */
export function startLine(
  day: string,
  tomorrow: string,
  now: string = today()
): string {
  const date = longDate(day, now);
  if (day === now) {
    return `Starts today, ${date}`;
  }
  if (day === tomorrow) {
    return `Starts tomorrow, ${date}`;
  }
  return day < now ? `Started on ${date}` : `Starts on ${date}`;
}
