import { describe, expect, it } from "vitest";

import { revealDistance, ROOM_BELOW } from "./keyboardReveal";

const view = { keyboardTop: 500, viewTop: 100 };

describe("revealing a text box above the keyboard", () => {
  it("stays still when the box and its button already show", () => {
    expect(revealDistance({ ...view, fieldHeight: 100, fieldTop: 200 })).toBe(
      0
    );
  });

  it("scrolls a covered box up with room for its button", () => {
    const distance = revealDistance({
      ...view,
      fieldHeight: 170,
      fieldTop: 450,
    });
    expect(450 + 170 - distance).toBe(500 - ROOM_BELOW);
  });

  it("leaves a box too tall to fit where iOS put the cursor", () => {
    expect(revealDistance({ ...view, fieldHeight: 600, fieldTop: 150 })).toBe(
      0
    );
  });

  it("keeps pace with a tall box as a line is added", () => {
    const tall = { ...view, fieldHeight: 600, fieldTop: 150 };
    expect(revealDistance({ ...tall, grown: 27 })).toBe(27);
  });

  it("stays still while a box that shows grows", () => {
    const short = { ...view, fieldHeight: 100, fieldTop: 200 };
    expect(revealDistance({ ...short, grown: 27 })).toBe(0);
  });
});
