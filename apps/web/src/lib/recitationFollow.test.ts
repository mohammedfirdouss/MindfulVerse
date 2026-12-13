import { describe, expect, it } from "vitest";

import { followScroll } from "./recitationFollow";

const band = { bottom: 600, top: 16 };

describe(followScroll, () => {
  it("stays put while a short verse is in view", () => {
    expect(followScroll({ bottom: 400, top: 100 }, null, band)).toBe(0);
  });

  it("brings a short verse under the dock up to the top", () => {
    expect(followScroll({ bottom: 760, top: 560 }, null, band)).toBe(544);
  });

  it("brings a short verse above the screen back down", () => {
    expect(followScroll({ bottom: 80, top: -120 }, null, band)).toBe(-136);
  });

  it("follows the word through a verse taller than the screen", () => {
    const verse = { bottom: 2000, top: 0 };
    expect(followScroll(verse, { bottom: 330, top: 300 }, band)).toBe(0);
    const below = followScroll(verse, { bottom: 650, top: 620 }, band);
    expect(below).toBeCloseTo(620 - 16 - 584 / 3);
  });

  it("brings a tall verse's start into view before its first word lights", () => {
    expect(followScroll({ bottom: 2700, top: 700 }, null, band)).toBe(684);
    expect(followScroll({ bottom: 2000, top: -500 }, null, band)).toBe(0);
  });
});
