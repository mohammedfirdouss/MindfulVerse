import { setDone, startPlan } from "@mindfulverse/core/khatm";
import type { KhatmLength, KhatmPlan } from "@mindfulverse/core/khatm";
import { describe, expect, it } from "vitest";

import { planHeading, starState, startLine } from "./khatmText";

const planWith = (done: number[], length: KhatmLength = 30): KhatmPlan => {
  let plan = startPlan("2026-12-09", 1, length);
  for (const n of done) {
    plan = setDone(plan, n, true, 2);
  }
  return plan;
};
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const DAY_12 = "2026-12-20";

describe(planHeading, () => {
  it("names the one part still waiting", () => {
    const plan = planWith(upTo(11).filter((n) => n !== 9));
    expect(planHeading(plan, DAY_12)).toStrictEqual({
      line: "10 done. Juz 9 is still waiting.",
      title: "Day 12 of 30",
    });
  });

  it("lists a few waiting parts and counts many", () => {
    expect(planHeading(planWith(upTo(8)), DAY_12).line).toBe(
      "8 done. Juz 9, 10 and 11 are still waiting."
    );
    expect(planHeading(planWith([]), DAY_12).line).toBe(
      "None done yet. 11 juz are still waiting."
    );
  });

  it("says nothing waits when all is read", () => {
    expect(planHeading(planWith([1, 2], 7), "2026-12-11")).toStrictEqual({
      line: "2 done.",
      title: "Day 3 of 7",
    });
  });

  it("covers the days after the plan and a finished plan", () => {
    expect(planHeading(planWith([1], 7), DAY_12).title).toBe(
      "Your 7 days are over"
    );
    expect(planHeading(planWith(upTo(7), 7), DAY_12).title).toBe(
      "You’ve completed the Qur’an"
    );
  });
});

describe(starState, () => {
  it("tells done, late, today and not yet apart", () => {
    const plan = planWith([1, 12]);
    expect([1, 9, 12, 13].map((n) => starState(plan, n, DAY_12))).toStrictEqual(
      ["done", "late", "done-today", "todo"]
    );
    expect(starState(planWith([]), 12, DAY_12)).toBe("today");
  });

  it("leaves every star plain before the first day", () => {
    expect(starState(planWith([]), 1, "2026-12-01")).toBe("todo");
  });
});

describe(startLine, () => {
  it("names today, tomorrow, and other days", () => {
    const line = (day: string) => startLine(day, "2026-12-21", DAY_12);
    expect(line(DAY_12)).toBe("Starts today, Sunday 20 December");
    expect(line("2026-12-21")).toBe("Starts tomorrow, Monday 21 December");
    expect(line("2027-01-01")).toBe("Starts on Friday 1 January 2027");
    expect(line("2026-12-10")).toBe("Started on Thursday 10 December");
  });
});
