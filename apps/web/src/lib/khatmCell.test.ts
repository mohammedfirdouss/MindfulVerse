import { describe, expect, it } from "vitest";

import { openCell } from "./khatmCell";

describe(openCell, () => {
  it("opens today's cell before any tap", () => {
    expect(openCell(undefined, 4)).toBe(4);
  });

  it("opens nothing when there is no today, as before a plan starts", () => {
    expect(openCell(undefined, null)).toBeNull();
  });

  it("follows the reader's tap, including closing every cell", () => {
    expect(openCell(9, 4)).toBe(9);
    expect(openCell(null, 4)).toBeNull();
  });
});
