import { setDone, startPlan } from "@mindfulverse/core/khatm";
import { describe, expect, it } from "vitest";

import { nearParts, partsLabel } from "./khatmRow";

describe(nearParts, () => {
  it("ends at today's part", () => {
    expect(nearParts(30, 12)).toStrictEqual([6, 7, 8, 9, 10, 11, 12]);
  });

  it("stays inside the plan before, early in and after it", () => {
    const first = [1, 2, 3, 4, 5, 6, 7];
    expect(nearParts(30, 0)).toStrictEqual(first);
    expect(nearParts(30, 3)).toStrictEqual(first);
    expect(nearParts(30, 45)).toStrictEqual([24, 25, 26, 27, 28, 29, 30]);
  });

  it("shows all seven manzils", () => {
    for (const day of [0, 4, 7, 20]) {
      expect(nearParts(7, day)).toStrictEqual([1, 2, 3, 4, 5, 6, 7]);
    }
  });
});

describe(partsLabel, () => {
  it("says how each part stands", () => {
    const plan = setDone(startPlan("2026-12-18", 1), 1, true, 2);
    expect(partsLabel(plan, [1, 2, 3, 4], "2026-12-20")).toBe(
      "Juz 1 done, Juz 2 still waiting, Juz 3 today, Juz 4 not yet"
    );
  });
});
