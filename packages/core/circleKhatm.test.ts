import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  removeItem: (k: string) => void store.delete(k),
  setItem: (k: string, v: string) => void store.set(k, v),
});

import {
  addDays,
  defaultKhatmStart,
  fetchJuzCounts,
  finishedLine,
  followKhatmPath,
  homeCircle,
  juzCountLine,
  juzCountsFromRows,
  juzStarState,
  juzTickLabel,
  khatmCirclesReady,
  khatmDay,
  khatmDayLine,
  khatmOver,
  khatmToday,
  lastNightLine,
  markCircleJuz,
  RAMADAN_1448,
  resetKhatmCirclesReady,
  startBaseFor,
  startDateLine,
  startRange,
  stepStart,
  todayJuz,
} from "./circleKhatm";
import type { JuzCounts, KhatmCall } from "./circleKhatm";
import {
  circleFromRow,
  createCircle,
  getJoinedCircles,
  joinCircle,
  setCircleMemberCall,
  updateCircle,
} from "./circles";
import type {
  CircleApi,
  CircleInsert,
  CircleRow,
  CircleUpdate,
  KhatmCircle,
} from "./circles";

const START = RAMADAN_1448;

const khatm: KhatmCircle = {
  code: "kkk234",
  name: "Ramadan friends",
  plan: "khatm30",
  startDay: START,
  surah: null,
  updatedAt: 0,
  verse: null,
  verseEnd: null,
};

const zeros = () => Array.from({ length: 30 }, () => 0);
const none = () => Array.from({ length: 30 }, () => false);

function counts(over: Partial<JuzCounts> = {}): JuzCounts {
  return { counts: zeros(), finished: 0, mine: none(), ...over };
}

beforeEach(() => {
  store.clear();
  resetKhatmCirclesReady();
});

describe("days", () => {
  it("counts the start day as day 1", () => {
    expect(khatmDay(START, "2027-02-08")).toBe(1);
    expect(khatmDay(START, "2027-02-11")).toBe(4);
    expect(khatmDay(START, "2027-02-07")).toBe(0);
    expect(khatmDay(START, "2027-03-09")).toBe(30);
    expect(khatmDay(START, "2027-03-10")).toBe(31);
  });

  it("gives today's juz only within the 30 days", () => {
    expect(todayJuz(START, "2027-02-07")).toBeNull();
    expect(todayJuz(START, "2027-02-08")).toBe(1);
    expect(todayJuz(START, "2027-03-08")).toBe(29);
    expect(todayJuz(START, "2027-03-09")).toBe(30);
    expect(todayJuz(START, "2027-03-10")).toBeNull();
    expect(khatmOver(START, "2027-03-09")).toBeFalsy();
    expect(khatmOver(START, "2027-03-10")).toBeTruthy();
  });

  it("crosses months and years by calendar date", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(khatmDay("2026-12-20", "2027-01-18")).toBe(30);
  });

  describe("in each time zone", () => {
    const { env } = (
      globalThis as unknown as {
        process: { env: Record<string, string | undefined> };
      }
    ).process;
    const original = env.TZ;
    afterEach(() => {
      if (original === undefined) {
        delete env.TZ;
      } else {
        env.TZ = original;
      }
    });

    it.each([
      ["Pacific/Auckland", "2027-02-11"],
      ["Asia/Riyadh", "2027-02-11"],
      ["Europe/London", "2027-02-10"],
      ["America/Los_Angeles", "2027-02-10"],
    ])("follows the local date in %s", (zone, day) => {
      env.TZ = zone;
      // 23:30 in London on 10 Feb is already 11 Feb further east.
      const now = new Date(Date.UTC(2027, 1, 10, 23, 30));
      expect(khatmToday(now)).toBe(day);
      expect(todayJuz(START, khatmToday(now))).toBe(
        day === "2027-02-11" ? 4 : 3
      );
    });

    it("turns to the next juz at local midnight", () => {
      env.TZ = "Africa/Lagos";
      const before = new Date(2027, 1, 10, 23, 59);
      const after = new Date(2027, 1, 11, 0, 0);
      expect(todayJuz(START, khatmToday(before))).toBe(3);
      expect(todayJuz(START, khatmToday(after))).toBe(4);
    });

    it("keeps whole days over a clock change", () => {
      env.TZ = "Europe/London";
      // British clocks go forward on 28 Mar 2027.
      expect(
        khatmDay("2027-03-20", khatmToday(new Date(2027, 2, 29, 0, 30)))
      ).toBe(10);
    });
  });
});

describe("lines", () => {
  it("says the day and today's juz", () => {
    expect(khatmDayLine(START, "2027-02-11")).toBe(
      "Day 4 of 30. Today: juz 4."
    );
    expect(khatmDayLine(START, "2027-03-09")).toBe(
      "Day 30 of 30. Today: juz 30."
    );
  });

  it("says when it starts, and nothing after day 30", () => {
    expect(khatmDayLine(START, "2026-12-24")).toBe("Starts on Mon 8 Feb 2027.");
    expect(khatmDayLine(START, "2027-02-01")).toBe("Starts on Mon 8 Feb.");
    expect(khatmDayLine(START, "2027-03-10")).toBeNull();
  });

  it("notes only on day 29 that Ramadan may end tonight", () => {
    expect(lastNightLine(START, "2027-03-08")).toBe(
      "Ramadan may end tonight. Juz 30 is open too."
    );
    expect(lastNightLine(START, "2027-03-07")).toBeNull();
    expect(lastNightLine(START, "2027-03-09")).toBeNull();
  });

  it("says the start date for the invite", () => {
    expect(startDateLine(START, "2026-12-24")).toBe("Starts on Mon 8 Feb 2027");
    expect(startDateLine(START, START)).toBe("Starts today, Mon 8 Feb");
    expect(startDateLine(START, "2027-02-11")).toBe("Started on Mon 8 Feb");
  });

  it("shows counts only from 2", () => {
    const c = counts({ counts: zeros().map((_, i) => (i === 3 ? 5 : 0)) });
    expect(juzCountLine(c, 4)).toBe("5 have read juz 4.");
    expect(juzCountLine(c, 5)).toBeNull();
    expect(juzCountLine(null, 4)).toBeNull();
    expect(juzCountLine(counts({ counts: zeros().fill(1) }), 4)).toBeNull();
    expect(finishedLine(counts({ finished: 3 }))).toBe(
      "3 have finished the Qur’an."
    );
    expect(finishedLine(counts({ finished: 1 }))).toBeNull();
    expect(finishedLine(null)).toBeNull();
  });

  it("names the tick and the follow link", () => {
    expect(juzTickLabel(4)).toBe("I’ve read juz 4");
    expect(followKhatmPath(khatm)).toBe("/khatm?start=2027-02-08");
  });

  it("keeps copy free of long dashes, middle dots and capitals", () => {
    const lines = [
      khatmDayLine(START, "2027-02-11"),
      lastNightLine(START, "2027-03-08"),
      startDateLine(START, "2026-12-24"),
      juzCountLine(counts({ counts: zeros().fill(2) }), 1),
    ].join(" ");
    expect(lines).not.toMatch(/[—–·]|[A-Z]{2,}/u);
  });
});

describe("stars", () => {
  const mine = none().map((_, i) => i === 1 || i === 3);
  const c = counts({ mine });

  it("lights ticked juz, and today's, and waits for missed ones", () => {
    expect(juzStarState(1, 4, c)).toBe("late");
    expect(juzStarState(2, 4, c)).toBe("done");
    expect(juzStarState(3, 4, c)).toBe("late");
    expect(juzStarState(4, 4, c)).toBe("done-today");
    expect(juzStarState(5, 4, c)).toBe("todo");
    expect(juzStarState(5, 5, c)).toBe("today");
    expect(juzStarState(30, 0, null)).toBe("todo");
    expect(juzStarState(30, 31, null)).toBe("late");
  });
});

describe("the start day", () => {
  it("defaults to 1 Ramadan 1448 by Umm al-Qura", () => {
    expect(defaultKhatmStart("2026-12-24")).toBe("2027-02-08");
    expect(defaultKhatmStart("2027-02-08")).toBe("2027-02-08");
  });

  it("stays on this Ramadan's first day while it lasts", () => {
    expect(defaultKhatmStart("2027-02-20")).toBe("2027-02-08");
  });

  it("looks to next Ramadan once this one is over", () => {
    const next = defaultKhatmStart("2027-03-20");
    expect(next > "2028-01-01" && next < "2028-02-15").toBeTruthy();
  });

  it("moves a day earlier or later, no further", () => {
    const range = startRange(START);
    expect(range).toStrictEqual({
      earliest: "2027-02-07",
      latest: "2027-02-09",
    });
    expect(stepStart(START, -1, range)).toBe("2027-02-07");
    expect(stepStart("2027-02-07", -1, range)).toBe("2027-02-07");
    expect(stepStart("2027-02-09", 1, range)).toBe("2027-02-09");
    expect(startRange(START, "2027-02-12").latest).toBe("2027-02-12");
  });

  it("finds the 1 Ramadan an existing start sits beside", () => {
    expect(startBaseFor("2027-02-07")).toBe(START);
    expect(startBaseFor("2027-02-08")).toBe(START);
    expect(startBaseFor("2027-02-09")).toBe(START);
  });
});

describe("Home's circle", () => {
  const surah = {
    ...khatm,
    code: "abc234",
    plan: null,
    startDay: null,
    surah: 18,
  } as const;

  it("is the khatm circle while it runs, else the one Home leads with", () => {
    expect(homeCircle(surah, [surah, khatm], "2027-02-11")).toBe(khatm);
    expect(homeCircle(surah, [surah, khatm], "2027-02-01")).toBe(surah);
    expect(homeCircle(surah, [surah, khatm], "2027-03-10")).toBe(surah);
    expect(homeCircle(null, [], "2027-02-11")).toBeNull();
    // A finished khatm circle joined first steps aside for the surah circle.
    expect(homeCircle(khatm, [khatm, surah], "2027-03-10")).toBe(surah);
    expect(homeCircle(khatm, [khatm], "2027-03-10")).toBeNull();
    expect(homeCircle(khatm, [khatm, surah], "2027-02-01")).toBe(khatm);
  });
});

describe("the circle", () => {
  it("reads a khatm row, and leaves out a plan it doesn't know", () => {
    expect(
      circleFromRow({
        code: "kkk234",
        name: "Ramadan friends",
        plan: "khatm30",
        start_day: "2027-02-08",
        surah: null,
        updated_at: "2027-01-01T00:00:00Z",
        verse: null,
        verse_end: null,
      })
    ).toStrictEqual({ ...khatm, updatedAt: Date.UTC(2027, 0, 1) });
    expect(
      circleFromRow({
        code: "kkk234",
        name: "x",
        plan: "khatm7",
        start_day: START,
      })
    ).toBeNull();
    expect(
      circleFromRow({
        code: "kkk234",
        name: "x",
        plan: "khatm30",
        start_day: "soon",
      })
    ).toBeNull();
  });

  it("reads an older server's row, with no plan, as a surah circle", () => {
    expect(
      circleFromRow({
        code: "abc234",
        name: "Friends",
        surah: 67,
        updated_at: "x",
        verse: 1,
        verse_end: 10,
      })
    ).toMatchObject({ plan: null, startDay: null, surah: 67, verseEnd: 10 });
  });

  it("keeps a joined khatm circle on the device", () => {
    const off = setCircleMemberCall(() => Promise.resolve(null));
    expect(joinCircle(khatm)).toBeTruthy();
    expect(getJoinedCircles()).toStrictEqual([khatm]);
    off();
  });

  it("is made with its plan and start day, and a surah circle without them", async () => {
    const off = setCircleMemberCall(() => Promise.resolve(null));
    const sent: CircleInsert[] = [];
    const api = {
      insert: (row: CircleInsert) => {
        sent.push(row);
        return Promise.resolve({
          data: [{ ...row, updated_at: "2027-01-01T00:00:00Z" } as CircleRow],
          error: null,
        });
      },
    } as unknown as CircleApi;
    const made = await createCircle(
      { name: " Ramadan  friends ", plan: "khatm30", startDay: START },
      api,
      () => new Uint8Array([0, 1, 2, 3, 4, 5])
    );
    expect(made).toMatchObject({
      ok: true,
      value: { plan: "khatm30", startDay: START },
    });
    await createCircle({ name: "Friends", surah: 18 }, api);
    expect(sent[0]).toMatchObject({
      name: "Ramadan friends",
      plan: "khatm30",
      start_day: START,
      surah: null,
    });
    expect(Object.keys(sent[1] ?? {}).sort()).toStrictEqual([
      "code",
      "name",
      "surah",
      "verse",
      "verse_end",
    ]);
    await expect(
      createCircle({ name: "x", plan: "khatm30", startDay: "2027-02-30" }, api)
    ).resolves.toMatchObject({ error: { kind: "invalid" }, ok: false });
    off();
  });

  it("moves its start day", async () => {
    const patches: CircleUpdate[] = [];
    const api = {
      update: (_code: string, patch: CircleUpdate) => {
        patches.push(patch);
        return Promise.resolve({
          data: [
            {
              code: "kkk234",
              name: "Ramadan friends",
              plan: "khatm30",
              start_day: "2027-02-09",
              surah: null,
              updated_at: "x",
              verse: null,
            } as CircleRow,
          ],
          error: null,
        });
      },
    } as unknown as CircleApi;
    await expect(
      updateCircle(
        "kkk234",
        { name: "Ramadan friends", startDay: "2027-02-09" },
        api
      )
    ).resolves.toMatchObject({ ok: true, value: { startDay: "2027-02-09" } });
    expect(patches).toStrictEqual([
      { name: "Ramadan friends", start_day: "2027-02-09" },
    ]);
    await expect(
      updateCircle("kkk234", { startDay: "9 Feb" }, api)
    ).resolves.toMatchObject({ ok: false });
  });
});

describe("the server", () => {
  const row = {
    counts: zeros().map((_, i) => (i === 3 ? 5 : 1)),
    finished: 1,
    mine: none().map((_, i) => i === 3),
  };

  it("reads the counts, hiding anything below 2", () => {
    expect(juzCountsFromRows([row])).toStrictEqual({
      counts: zeros().map((_, i) => (i === 3 ? 5 : 0)),
      finished: 0,
      mine: row.mine,
    });
    expect(juzCountsFromRows([])).toBeNull();
    expect(juzCountsFromRows([{ ...row, counts: [1] }])).toBeNull();
    expect(juzCountsFromRows({ message: "no function" })).toBeNull();
  });

  it("asks for a circle's counts, and gives null where the server can't", async () => {
    const calls: unknown[] = [];
    const call: KhatmCall = (fn, args) => {
      calls.push([fn, args.p_code]);
      return Promise.resolve({ data: [row], error: null });
    };
    await expect(fetchJuzCounts("kkk234", call)).resolves.toMatchObject({
      finished: 0,
    });
    expect(calls).toStrictEqual([["circle_juz_counts", "kkk234"]]);
    await expect(
      fetchJuzCounts("kkk234", () =>
        Promise.resolve({ data: null, error: { code: "PGRST202" } })
      )
    ).resolves.toBeNull();
    await expect(
      fetchJuzCounts("kkk234", () => Promise.reject(new TypeError("offline")))
    ).resolves.toBeNull();
    await expect(fetchJuzCounts("NOPE", call)).resolves.toBeNull();
  });

  it("ticks a juz only in a circle joined here, juz 1 to 30", async () => {
    const off = setCircleMemberCall(() => Promise.resolve(null));
    const sent: unknown[] = [];
    const call: KhatmCall = (fn, args) => {
      sent.push([fn, args.p_juz, args.p_read]);
      return Promise.resolve({ data: [row], error: null });
    };
    await expect(markCircleJuz(khatm, 4, true, call)).resolves.toBeNull();
    joinCircle(khatm);
    await expect(markCircleJuz(khatm, 4, true, call)).resolves.not.toBeNull();
    await expect(markCircleJuz(khatm, 0, true, call)).resolves.toBeNull();
    await expect(markCircleJuz(khatm, 31, true, call)).resolves.toBeNull();
    await expect(markCircleJuz(khatm, 4, false, call)).resolves.not.toBeNull();
    expect(sent).toStrictEqual([
      ["circle_mark_juz", 4, true],
      ["circle_mark_juz", 4, false],
    ]);
    off();
  });

  it("offers khatm circles only once the server has them", async () => {
    let asked = 0;
    const older: KhatmCall = () => {
      asked += 1;
      return Promise.resolve({ data: null, error: { code: "PGRST202" } });
    };
    await expect(khatmCirclesReady(older)).resolves.toBeFalsy();
    await expect(
      khatmCirclesReady(() => Promise.reject(new TypeError("offline")))
    ).resolves.toBeFalsy();
    const ready: KhatmCall = () => {
      asked += 1;
      return Promise.resolve({ data: [], error: null });
    };
    await expect(khatmCirclesReady(ready)).resolves.toBeTruthy();
    await expect(khatmCirclesReady(older)).resolves.toBeTruthy();
    expect(asked).toBe(2);
  });
});
