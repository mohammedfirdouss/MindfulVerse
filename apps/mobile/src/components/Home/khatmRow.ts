// The row of stars in Home's Khatm plan. No React Native imports, so vitest
// runs it.
import { partName } from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";

import { partState } from "../Khatm/khatmModel";

const ROW = 7;

/** Up to seven parts ending at `day`'s, or the nearest seven near either end
 *  of the plan. */
export function nearParts(length: number, day: number): number[] {
  const count = Math.min(ROW, length);
  const last = Math.min(Math.max(day, count), length);
  return Array.from({ length: count }, (_, i) => last - count + 1 + i);
}

const SPOKEN = {
  done: "done",
  late: "still waiting",
  today: "today",
  todo: "not yet",
} as const;

/** The row in words: "Juz 6 done, Juz 7 still waiting, Juz 8 today". */
export function partsLabel(
  plan: KhatmPlan,
  parts: number[],
  day: string
): string {
  return parts
    .map((n) => `${partName(plan, n)} ${SPOKEN[partState(plan, n, day)]}`)
    .join(", ");
}
