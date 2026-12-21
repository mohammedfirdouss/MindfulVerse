import { describe, expect, it } from "vitest";

import { followScroll, partOf } from "./recitationFollow";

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

describe(partOf, () => {
  const block = { bottom: 1100, top: 100 };

  it("places words by their share of the block", () => {
    expect(partOf(block, 1, 1, 10)).toStrictEqual({ bottom: 200, top: 100 });
    expect(partOf(block, 6, 10, 10)).toStrictEqual({ bottom: 1100, top: 600 });
  });

  it("is at least a line tall, inside the block", () => {
    expect(partOf(block, 5, 5, 100, 48)).toStrictEqual({
      bottom: 188,
      top: 140,
    });
    expect(partOf(block, 100, 100, 100, 48)).toStrictEqual({
      bottom: 1100,
      top: 1090,
    });
  });

  it("is the whole block when there are no words", () => {
    expect(partOf(block, 1, 1, 0)).toStrictEqual(block);
  });
});
