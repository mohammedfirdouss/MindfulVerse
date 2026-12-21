// Pure Home logic, ported from apps/web/src/pages/Home.tsx. No React Native
// imports here so vitest can run it under the root `npm test`.
import { continueReading } from "@mindfulverse/core/progress";

export function greeting(hour: number): string {
  if (hour < 5) {
    return "Peace be upon you tonight";
  }
  if (hour < 12) {
    return "Peace be upon you this morning";
  }
  if (hour < 18) {
    return "Peace be upon you today";
  }
  return "Peace be upon you this evening";
}

// The returning line is shared with web: a count from day 2, or a welcome
// back after a break.
export { streakLine } from "@mindfulverse/core/streakLine";

const STREAK_STARS = 7;

/** A star per day of the run, up to a week: today's is gold, earlier days are
 *  blue, the rest wait. None without a run. */
export function streakStars(streak: number): ("done" | "today" | "todo")[] {
  if (streak < 2) {
    return [];
  }
  const lit = Math.min(streak, STREAK_STARS);
  return Array.from({ length: STREAK_STARS }, (_, i) => {
    if (i === lit - 1) {
      return "today";
    }
    return i < lit ? "done" : "todo";
  });
}

export interface VersePos {
  surah: number;
  ayah: number;
}

/** The Read entry's description: continue where the reader stopped. */
export function readDesc(
  lastRead: VersePos | null,
  name: string | undefined
): string {
  return lastRead
    ? continueReading(lastRead, name)
    : "The Qur’an, with translation and commentary.";
}
