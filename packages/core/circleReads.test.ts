import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  removeItem: (k: string) => void store.delete(k),
  setItem: (k: string, v: string) => void store.set(k, v),
});

import {
  canMarkRead,
  circleReadLine,
  fetchCircleReads,
  markCircleRead,
  readsFromRows,
  readsMatch,
  readTickLabel,
} from "./circleReads";
import type { CircleReads, CircleReadsCall } from "./circleReads";
import { joinCircle, setCircleMemberCall } from "./circles";
import type { Circle } from "./circles";

const circle: Circle = {
  code: "abc234",
  name: "Friday friends",
  plan: null,
  startDay: null,
  surah: 67,
  updatedAt: 0,
  verse: 1,
  verseEnd: 10,
};

const row = {
  mine: true,
  read_count: 4,
  surah: 67,
  verse: 1,
  verse_end: 10,
};

const reads = (over: Partial<CircleReads> = {}): CircleReads => ({
  mine: false,
  read: 4,
  surah: 67,
  verse: 1,
  verseEnd: 10,
  ...over,
});

const answering =
  (data: unknown, error: unknown = null): CircleReadsCall =>
  async () =>
    await Promise.resolve({ data, error });

beforeEach(() => {
  store.clear();
  setCircleMemberCall(async () => await Promise.resolve(null));
});

describe(readsFromRows, () => {
  it("reads the server's one row", () => {
    expect(readsFromRows([row])).toStrictEqual(reads({ mine: true }));
  });

  it("keeps a whole-surah circle's empty portion", () => {
    expect(
      readsFromRows([
        { mine: false, read_count: 0, surah: 36, verse: null, verse_end: null },
      ])
    ).toStrictEqual({
      mine: false,
      read: 0,
      surah: 36,
      verse: null,
      verseEnd: null,
    });
  });

  it.each([[[]], [null], ["nope"], [[{ read_count: -1, surah: 67 }]]])(
    "is null for %j",
    (data) => {
      expect(readsFromRows(data)).toBeNull();
    }
  );
});

describe(readsMatch, () => {
  it("is true only for the verses the circle shows", () => {
    expect(readsMatch(reads(), circle)).toBeTruthy();
    expect(readsMatch(reads({ verse: 11, verseEnd: 14 }), circle)).toBeFalsy();
    expect(readsMatch(reads({ verseEnd: null }), circle)).toBeFalsy();
    expect(readsMatch(reads({ surah: 68 }), circle)).toBeFalsy();
    expect(readsMatch(null, circle)).toBeFalsy();
  });

  it("is false for a whole-surah circle", () => {
    const whole = { ...circle, verse: null, verseEnd: null };
    expect(
      readsMatch(reads({ verse: null, verseEnd: null }), whole)
    ).toBeFalsy();
  });
});

describe(circleReadLine, () => {
  it("says how many of the circle have read, never who", () => {
    expect(circleReadLine(reads(), 7, circle)).toBe(
      "4 of 7 have read this week’s verses."
    );
  });

  it("says verse for a single focus verse", () => {
    const one = { ...circle, verseEnd: null };
    expect(circleReadLine(reads({ verseEnd: null }), 7, one)).toBe(
      "4 of 7 have read this week’s verse."
    );
  });

  it("is hidden below two, so no one is singled out", () => {
    expect(
      circleReadLine(reads({ read: 1, mine: true }), 7, circle)
    ).toBeNull();
    expect(circleReadLine(reads({ read: 0 }), 7, circle)).toBeNull();
  });

  it("leaves out the members when that count can't be trusted", () => {
    const line = "3 have read this week’s verses.";
    expect(circleReadLine(reads({ read: 3 }), null, circle)).toBe(line);
    expect(circleReadLine(reads({ read: 3 }), 2, circle)).toBe(line);
    expect(circleReadLine(reads({ read: 3 }), 1, circle)).toBe(line);
  });

  it("is hidden for a count of other verses or none at all", () => {
    expect(circleReadLine(reads({ verse: 11 }), 7, circle)).toBeNull();
    expect(circleReadLine(null, 7, circle)).toBeNull();
  });

  it("uses no em dashes, middle dots or capitals beyond the first", () => {
    const line = circleReadLine(reads(), 7, circle) ?? "";
    expect(line).not.toMatch(/[—·]/u);
    expect(readTickLabel(circle)).toBe("I’ve read this week’s verses");
  });
});

describe(fetchCircleReads, () => {
  it("asks with the code and this device's install id only", async () => {
    const call = vi.fn(answering([row]));
    await expect(fetchCircleReads(circle.code, call)).resolves.toStrictEqual(
      reads({ mine: true })
    );
    expect(call).toHaveBeenCalledWith("circle_read_count", {
      p_code: circle.code,
      p_install_id: expect.stringMatching(/^[0-9a-f-]{36}$/u),
    });
  });

  it("is null on a server without the feature, an error or a throw", async () => {
    const missing = { code: "PGRST202", message: "function not found" };
    await expect(
      fetchCircleReads(circle.code, answering(null, missing))
    ).resolves.toBeNull();
    await expect(
      fetchCircleReads(circle.code, async () => {
        throw new TypeError("network");
      })
    ).resolves.toBeNull();
  });

  it("never asks about a malformed code", async () => {
    const call = vi.fn(answering([row]));
    await expect(fetchCircleReads("NOPE", call)).resolves.toBeNull();
    expect(call).not.toHaveBeenCalled();
  });
});

describe(markCircleRead, () => {
  it("sends the portion shown, so a moved-on circle ignores it", async () => {
    joinCircle(circle);
    const call = vi.fn(answering([row]));
    await expect(markCircleRead(circle, true, call)).resolves.toStrictEqual(
      reads({ mine: true })
    );
    expect(call).toHaveBeenCalledWith("circle_mark_read", {
      p_code: circle.code,
      p_install_id: expect.any(String),
      p_read: true,
      p_surah: 67,
      p_verse: 1,
      p_verse_end: 10,
    });
  });

  it("sends the same install id as the count, so one phone counts once", async () => {
    joinCircle(circle);
    const call = vi.fn(answering([row]));
    await fetchCircleReads(circle.code, call);
    await markCircleRead(circle, false, call);
    const [[, asked], [, marked]] = call.mock.calls;
    expect(marked.p_install_id).toBe(asked.p_install_id);
    expect(marked.p_read).toBeFalsy();
  });

  it("does nothing outside the circle or in a whole-surah circle", async () => {
    const call = vi.fn(answering([row]));
    await expect(markCircleRead(circle, true, call)).resolves.toBeNull();
    const whole = { ...circle, verse: null, verseEnd: null };
    joinCircle(whole);
    await expect(markCircleRead(whole, true, call)).resolves.toBeNull();
    expect(call).not.toHaveBeenCalled();
  });

  it("is null on any error, without throwing", async () => {
    joinCircle(circle);
    await expect(
      markCircleRead(circle, true, answering(null, { code: "404" }))
    ).resolves.toBeNull();
  });
});

describe(canMarkRead, () => {
  it("offers the tick only to members, with a count for these verses", () => {
    expect(canMarkRead(reads(), circle, true)).toBeTruthy();
    expect(canMarkRead(reads(), circle, false)).toBeFalsy();
    expect(canMarkRead(null, circle, true)).toBeFalsy();
    expect(canMarkRead(reads({ verse: 11 }), circle, true)).toBeFalsy();
  });
});
