import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  removeItem: (k: string) => store.delete(k),
  setItem: (k: string, v: string) => store.set(k, v),
});

import {
  doneCount,
  endKhatm,
  formatStartNote,
  getKhatm,
  isDone,
  isFinished,
  KHATM_DAYS,
  markJuz,
  mergeKhatm,
  parseKhatm,
  planDay,
  setDone,
  startKhatm,
  startPlan,
  todayJuz,
  waitingJuz,
} from "./khatm";
import type { KhatmPlan } from "./khatm";

const doneThrough = (plan: KhatmPlan, last: number): KhatmPlan => {
  let p = plan;
  for (let n = 1; n <= last; n += 1) {
    p = setDone(p, n, true, n);
  }
  return p;
};

describe("plan days", () => {
  const plan = startPlan("2027-02-08", 1);

  it("starts on day 1 with juz 1", () => {
    expect(KHATM_DAYS).toBe(30);
    expect(planDay(plan, "2027-02-08")).toBe(1);
    expect(todayJuz(plan, "2027-02-08")).toBe(1);
    expect(waitingJuz(plan, "2027-02-08")).toStrictEqual([]);
  });

  it("has nothing for today or waiting before it starts", () => {
    expect(planDay(plan, "2027-02-05")).toBe(0);
    expect(todayJuz(plan, "2027-02-05")).toBeNull();
    expect(waitingJuz(plan, "2027-02-05")).toStrictEqual([]);
  });

  it("lists missed juz behind today, most recent first", () => {
    const p = doneThrough(plan, 11);
    expect(planDay(p, "2027-02-21")).toBe(14);
    expect(todayJuz(p, "2027-02-21")).toBe(14);
    expect(waitingJuz(p, "2027-02-21")).toStrictEqual([13, 12]);
  });

  it("keeps every undone juz waiting after day 30", () => {
    const p = doneThrough(plan, 27);
    expect(planDay(p, "2027-03-14")).toBe(35);
    expect(todayJuz(p, "2027-03-14")).toBeNull();
    expect(waitingJuz(p, "2027-03-14")).toStrictEqual([30, 29, 28]);
  });

  it("counts across a month end and a clock change", () => {
    expect(planDay(startPlan("2027-03-25", 1), "2027-04-02")).toBe(9);
  });
});

describe("done and finished", () => {
  it("marks, undoes and finishes", () => {
    const plan = startPlan("2027-02-08", 1);
    const one = setDone(plan, 1, true, 5);
    expect(isDone(one, 1)).toBeTruthy();
    expect(doneCount(one)).toBe(1);
    expect(isDone(setDone(one, 1, false, 6), 1)).toBeFalsy();
    expect(isFinished(one)).toBeFalsy();
    expect(isFinished(doneThrough(plan, 30))).toBeTruthy();
  });

  it("ignores juz outside 1 to 30", () => {
    const plan = startPlan("2027-02-08", 1);
    expect(setDone(plan, 31, true, 2)).toStrictEqual(plan);
    expect(setDone(plan, 0, true, 2)).toStrictEqual(plan);
  });
});

describe(mergeKhatm, () => {
  const a = startPlan("2027-02-08", 100);

  it("keeps whichever side has a plan", () => {
    expect(mergeKhatm(a, null)).toStrictEqual(a);
    expect(mergeKhatm(null, a)).toStrictEqual(a);
    expect(mergeKhatm(null, null)).toBeNull();
  });

  it("lets a newer plan replace an older one", () => {
    const newer = startPlan("2027-03-01", 200);
    expect(mergeKhatm(a, newer)).toStrictEqual(newer);
    expect(mergeKhatm(newer, a)).toStrictEqual(newer);
  });

  it("settles each juz by its latest change", () => {
    const phone = setDone(setDone(a, 1, true, 10), 2, true, 10);
    const web = setDone(setDone(a, 1, false, 20), 3, true, 5);
    const merged = mergeKhatm(phone, web);
    expect(merged && isDone(merged, 1)).toBeFalsy();
    expect(merged && isDone(merged, 2)).toBeTruthy();
    expect(merged && isDone(merged, 3)).toBeTruthy();
  });

  it("keeps the end of a plan", () => {
    const ended = { ...a, endedAt: 300 };
    expect(mergeKhatm(a, ended)?.endedAt).toBe(300);
    const later = { ...a, endedAt: 400 };
    expect(mergeKhatm(later, ended)?.endedAt).toBe(400);
    expect(mergeKhatm(ended, later)?.endedAt).toBe(400);
  });

  it("keeps a juz done when two devices changed it at the same moment", () => {
    const done = setDone(a, 1, true, 10);
    const undone = setDone(a, 1, false, 10);
    expect(mergeKhatm(done, undone)).toStrictEqual(done);
    expect(mergeKhatm(undone, done)).toStrictEqual(done);
  });
});

describe(parseKhatm, () => {
  it("rejects junk", () => {
    for (const junk of [
      null,
      4,
      "x",
      [],
      {},
      { id: 1 },
      { id: "a", startDay: "nope", createdAt: 1, juz: {} },
    ]) {
      expect(parseKhatm(junk)).toBeNull();
    }
  });

  it("keeps a valid plan and drops bad juz", () => {
    const plan = parseKhatm({
      createdAt: 1,
      id: "1",
      juz: {
        "1": { at: 2, done: true },
        "99": { at: 2, done: true },
        "2": "x",
      },
      startDay: "2027-02-08",
    });
    expect(plan?.juz).toStrictEqual({ "1": { at: 2, done: true } });
  });
});

describe("the start note", () => {
  it("names the weekday and date", () => {
    expect(formatStartNote("2027-02-08")).toBe(
      "Your Khatm plan starts on Mon 8 Feb."
    );
  });
});

describe("saved on the device", () => {
  beforeEach(() => {
    store.clear();
  });

  it("starts, marks, ends and survives junk", () => {
    expect(getKhatm()).toBeNull();
    startKhatm("2027-02-08");
    markJuz(1, true);
    expect(getKhatm() && isDone(getKhatm() as KhatmPlan, 1)).toBeTruthy();
    endKhatm();
    expect(getKhatm()).toBeNull();
    localStorage.setItem("mindfulverse.khatm.v1", "{bad json");
    expect(getKhatm()).toBeNull();
  });
});
