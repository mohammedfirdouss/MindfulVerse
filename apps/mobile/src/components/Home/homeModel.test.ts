import { describe, expect, it } from "vitest";

import { greeting, readDesc, streakLine, streakStars } from "./homeModel";

describe(greeting, () => {
  it("follows the hour like web", () => {
    expect(greeting(0)).toBe("Peace be upon you tonight");
    expect(greeting(4)).toBe("Peace be upon you tonight");
    expect(greeting(5)).toBe("Peace be upon you this morning");
    expect(greeting(11)).toBe("Peace be upon you this morning");
    expect(greeting(12)).toBe("Peace be upon you today");
    expect(greeting(17)).toBe("Peace be upon you today");
    expect(greeting(18)).toBe("Peace be upon you this evening");
    expect(greeting(23)).toBe("Peace be upon you this evening");
  });
});

describe(streakLine, () => {
  it("appears from day 2", () => {
    expect(streakLine(0)).toBeNull();
    expect(streakLine(1)).toBeNull();
    expect(streakLine(2)).toBe("Day 2 of returning to the Qur’an");
  });
});

describe(streakStars, () => {
  it("ends the run with today", () => {
    expect(streakStars(2)).toStrictEqual([
      "done",
      "today",
      "todo",
      "todo",
      "todo",
      "todo",
      "todo",
    ]);
  });

  it("stays at a week for longer runs", () => {
    const week = [...Array.from({ length: 6 }, () => "done"), "today"];
    expect(streakStars(7)).toStrictEqual(week);
    expect(streakStars(40)).toStrictEqual(week);
  });

  it("has no stars without a run, as on a welcome back", () => {
    expect(streakStars(0)).toStrictEqual([]);
    expect(streakStars(1)).toStrictEqual([]);
  });
});

describe(readDesc, () => {
  it("offers to continue the last read verse", () => {
    expect(readDesc({ ayah: 255, surah: 2 }, "Al-Baqarah")).toBe(
      "Continue Al-Baqarah, verse 255"
    );
    expect(readDesc(null, undefined)).toBe(
      "The Qur’an, with translation and commentary."
    );
  });
});
