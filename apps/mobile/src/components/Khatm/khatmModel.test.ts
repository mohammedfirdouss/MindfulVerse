import { MANZIL_DAYS, setDone, startPlan } from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";
import { describe, expect, it } from "vitest";

import {
  addDays,
  cardState,
  clampStart,
  dayLine,
  juzStart,
  latestStart,
  manzilRange,
  partRows,
  partState,
  planSummary,
  startLine,
} from "./khatmModel";

const plan = startPlan("2027-02-08", 1);
const week = startPlan("2027-02-08", 1, MANZIL_DAYS);
const doneThrough = (p: KhatmPlan, last: number): KhatmPlan => {
  let out = p;
  for (let n = 1; n <= last; n += 1) {
    out = setDone(out, n, true, n);
  }
  return out;
};

describe(addDays, () => {
  it("steps whole days across months and years", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
});

describe(clampStart, () => {
  it("keeps the start between today and a year ahead", () => {
    expect(clampStart("2026-10-01", "2026-11-29")).toBe("2026-10-31");
    expect(clampStart("2026-11-20", "2026-11-29")).toBe("2026-11-20");
    expect(clampStart("2027-02-08", "2026-11-29")).toBe("2027-02-08");
    expect(clampStart("2030-01-01", "2026-11-29")).toBe("2027-11-29");
  });

  it("lets a 7-day plan start at most 6 days back", () => {
    expect(clampStart("2026-11-01", "2026-11-29", MANZIL_DAYS)).toBe(
      "2026-11-23"
    );
    expect(clampStart("2026-11-25", "2026-11-29", MANZIL_DAYS)).toBe(
      "2026-11-25"
    );
  });
});

describe(latestStart, () => {
  it("is a year from today, where stepping later stops", () => {
    expect(latestStart("2026-11-29")).toBe("2027-11-29");
    expect(latestStart("2027-02-28")).toBe("2028-02-28");
    const last = latestStart("2026-11-29");
    expect(clampStart(addDays(last, 1), "2026-11-29")).toBe(last);
  });
});

describe(manzilRange, () => {
  it("names the surahs a manzil covers", () => {
    const names = new Map([
      [1, "Al-Fatihah"],
      [4, "An-Nisa"],
      [50, "Qaf"],
      [114, "An-Nas"],
    ]);
    expect(manzilRange(1, names)).toBe("Al-Fatihah to An-Nisa");
    expect(manzilRange(7, names)).toBe("Qaf to An-Nas");
    expect(manzilRange(2, names)).toBe("Surah 5 to Surah 9");
    expect(manzilRange(8, names)).toBeNull();
  });
});

describe(partRows, () => {
  it("keeps seven on one row and thirty in full rows", () => {
    expect(partRows(7, 7)).toStrictEqual([[1, 2, 3, 4, 5, 6, 7]]);
    const month = partRows(30, 6);
    expect(month.map((row) => row.length)).toStrictEqual([6, 6, 6, 6, 6]);
    expect(month.flat()).toStrictEqual(
      Array.from({ length: 30 }, (_, i) => i + 1)
    );
  });
});

describe(juzStart, () => {
  it("finds where a juz begins", () => {
    const juz = [
      { first: "1:1", last: "2:141", n: 1 },
      { first: "2:142", last: "2:252", n: 2 },
    ];
    expect(juzStart(juz, 2)).toStrictEqual({ ayah: 142, surah: 2 });
    expect(juzStart(juz, 9)).toBeNull();
  });
});

describe(cardState, () => {
  it("covers no plan, upcoming, active and finished", () => {
    expect(cardState(null, "2027-02-08")).toStrictEqual({ kind: "none" });
    expect(cardState(plan, "2027-02-01")).toStrictEqual({
      kind: "upcoming",
      startDay: "2027-02-08",
    });
    expect(cardState(doneThrough(plan, 11), "2027-02-21")).toStrictEqual({
      day: 14,
      kind: "active",
      today: 14,
      waiting: [13, 12],
    });
    expect(cardState(doneThrough(plan, 30), "2027-02-21")).toStrictEqual({
      kind: "finished",
    });
  });

  it("follows a 7-day plan", () => {
    expect(cardState(doneThrough(week, 2), "2027-02-12")).toStrictEqual({
      day: 5,
      kind: "active",
      today: 5,
      waiting: [4, 3],
    });
    expect(cardState(doneThrough(week, 5), "2027-02-20")).toStrictEqual({
      day: 13,
      kind: "active",
      today: null,
      waiting: [7, 6],
    });
    expect(cardState(doneThrough(week, 7), "2027-02-10")).toStrictEqual({
      kind: "finished",
    });
  });

  it("hides today's juz once it is done", () => {
    const state = cardState(setDone(plan, 1, true, 2), "2027-02-08");
    expect(state).toMatchObject({ kind: "active", today: null });
  });
});

describe(dayLine, () => {
  it("says the day and today's juz", () => {
    expect(dayLine(plan, 14, 14)).toBe("Day 14 of 30. Today: juz 14");
    expect(dayLine(plan, 14, null)).toBe("Day 14 of 30. Today’s juz is done.");
    expect(dayLine(plan, 35, null)).toBe(
      "Your 30 days are over. Read the rest at your own pace."
    );
  });

  it("says the day and today's manzil on a 7-day plan", () => {
    expect(dayLine(week, 3, 3)).toBe("Day 3 of 7. Today: manzil 3");
    expect(dayLine(week, 3, null)).toBe("Day 3 of 7. Today’s manzil is done.");
    expect(dayLine(week, 8, null)).toBe(
      "Your 7 days are over. Read the rest at your own pace."
    );
  });
});

describe(partState, () => {
  it("tells done, today, late and still to come apart", () => {
    const p = setDone(plan, 1, true, 2);
    const states = [1, 2, 3, 4].map((n) => partState(p, n, "2027-02-10"));
    expect(states).toStrictEqual(["done", "late", "today", "todo"]);
  });

  it("has nothing late before the start, and all undone late after the end", () => {
    expect(partState(plan, 1, "2027-02-01")).toBe("todo");
    expect(partState(week, 7, "2027-02-20")).toBe("late");
  });
});

describe(planSummary, () => {
  const without = (p: KhatmPlan, missed: number[]) => {
    let out = p;
    for (const n of missed) {
      out = setDone(out, n, false, 100);
    }
    return out;
  };
  const day12 = "2027-02-19";

  it("says the day, what is done and what waits", () => {
    const p = doneThrough(plan, 11);
    expect(planSummary(p, day12)).toStrictEqual({
      line: "11 done.",
      title: "Day 12 of 30",
    });
    const line = (missed: number[]) =>
      planSummary(without(p, missed), day12).line;
    expect(line([9])).toBe("10 done. Juz 9 is still waiting.");
    expect(line([9, 8])).toBe("9 done. Juz 8 and 9 are still waiting.");
    expect(line([3, 8, 9])).toBe("8 done. Juz 3, 8 and 9 are still waiting.");
    expect(line([3, 4, 8, 9])).toBe("7 done. 4 juz are still waiting.");
  });

  it("points to today's part when nothing is done or waiting", () => {
    expect(planSummary(week, "2027-02-08")).toStrictEqual({
      line: "Start with manzil 1 today.",
      title: "Day 1 of 7",
    });
    expect(planSummary(week, "2027-02-09").line).toBe(
      "Manzil 1 is still waiting."
    );
    expect(planSummary(week, "2027-02-13").line).toBe(
      "5 manzils are still waiting."
    );
  });

  it("covers plans not started, past their last day and finished", () => {
    expect(planSummary(plan, "2027-02-01")).toStrictEqual({
      line: "Your Khatm plan starts on Mon 8 Feb.",
      title: "30 days, a juz a day",
    });
    expect(planSummary(doneThrough(week, 5), "2027-02-20")).toStrictEqual({
      line: "5 done. Read the rest at your own pace.",
      title: "Your 7 days are over",
    });
    expect(planSummary(doneThrough(week, 7), "2027-02-20").line).toBe(
      "All 7 manzils are done."
    );
  });
});

describe(startLine, () => {
  it("names the day, with the year only when it differs", () => {
    const line = (day: string) => startLine(day, "2026-12-20");
    expect(line("2026-12-20")).toBe("Starts today, Sunday 20 December");
    expect(line("2026-12-21")).toBe("Starts tomorrow, Monday 21 December");
    expect(line("2026-12-18")).toBe("Started on Friday 18 December");
    expect(line("2027-02-08")).toBe("Starts on Monday 8 February 2027");
  });
});
