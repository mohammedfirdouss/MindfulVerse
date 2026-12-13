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
