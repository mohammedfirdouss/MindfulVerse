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
  hijriDate,
  isDone,
  isFinished,
  KHATM_DAYS,
  manzilSurahs,
  MANZIL_DAYS,
  markJuz,
  partName,
  planLength,
  mergeKhatm,
  parseKhatm,
  planDay,
  setDone,
  shortDate,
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

describe("the 7-day plan", () => {
  const plan = startPlan("2027-02-08", 1, MANZIL_DAYS);

  it("has 7 days, a manzil a day", () => {
    expect(planLength(plan)).toBe(7);
    expect(partName(plan, 3)).toBe("Manzil 3");
    expect(partName(startPlan("2027-02-08", 1), 3)).toBe("Juz 3");
    expect(todayJuz(plan, "2027-02-14")).toBe(7);
    expect(todayJuz(plan, "2027-02-15")).toBeNull();
  });

  it("finishes after 7 and ignores parts past 7", () => {
    const p = doneThrough(plan, 7);
    expect(doneCount(p)).toBe(7);
    expect(isFinished(p)).toBeTruthy();
    expect(setDone(plan, 8, true, 2)).toStrictEqual(plan);
  });

  it("keeps every undone manzil waiting after day 7", () => {
    const p = doneThrough(plan, 4);
    expect(waitingJuz(p, "2027-02-20")).toStrictEqual([7, 6, 5]);
  });

  it("covers every surah once, in order", () => {
    const surahs: number[] = [];
    for (let n = 1; n <= MANZIL_DAYS; n += 1) {
      const m = manzilSurahs(n);
      for (let s = m?.first ?? 0; s <= (m?.last ?? -1); s += 1) {
        surahs.push(s);
      }
    }
    expect(surahs).toStrictEqual(Array.from({ length: 114 }, (_, i) => i + 1));
    expect(manzilSurahs(1)).toStrictEqual({ first: 1, last: 4 });
    expect(manzilSurahs(7)).toStrictEqual({ first: 50, last: 114 });
    expect(manzilSurahs(8)).toBeNull();
  });

  it("stays 7 days when an older app drops the days field", () => {
    const { days: _dropped, ...old } = setDone(plan, 2, true, 3);
    const back = parseKhatm(old);
    expect(back && planLength(back)).toBe(7);
    expect(back?.days).toBe(7);
    expect(back && isDone(back, 2)).toBeTruthy();
  });

  it("drops marks past 7 when reading a 7-day plan", () => {
    const back = parseKhatm({
      ...plan,
      juz: { "3": { at: 2, done: true }, "9": { at: 2, done: true } },
    });
    expect(back?.juz).toStrictEqual({ "3": { at: 2, done: true } });
  });

  it("reads a 30-day plan saved before 7-day plans existed", () => {
    const back = parseKhatm({
      createdAt: 1,
      id: "1",
      juz: { "30": { at: 2, done: true } },
      startDay: "2027-02-08",
    });
    expect(back && planLength(back)).toBe(30);
    expect(back?.days).toBeUndefined();
    expect(back && isDone(back, 30)).toBeTruthy();
  });

  it("keeps 7 days through a merge", () => {
    const merged = mergeKhatm(
      setDone(plan, 1, true, 5),
      setDone(plan, 2, true, 6)
    );
    expect(merged && planLength(merged)).toBe(7);
    expect(merged && doneCount(merged)).toBe(2);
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
    expect(formatStartNote("2027-02-08", "2027-01-20")).toBe(
      "Your Khatm plan starts on Mon 8 Feb."
    );
  });
});

describe(shortDate, () => {
  it("leaves the year out for a day this year", () => {
    expect(shortDate("2026-12-13", "2026-01-01")).toBe("Sun 13 Dec");
  });

  it("adds the year for a day in another year", () => {
    expect(shortDate("2027-12-13", "2026-12-13")).toBe("Mon 13 Dec 2027");
    expect(shortDate("2025-06-02", "2026-12-13")).toBe("Mon 2 Jun 2025");
  });

  it("changes at the turn of the year", () => {
    expect(shortDate("2027-01-01", "2026-12-31")).toBe("Fri 1 Jan 2027");
    expect(shortDate("2026-12-31", "2026-12-31")).toBe("Thu 31 Dec");
    expect(shortDate("2027-01-01", "2027-01-01")).toBe("Fri 1 Jan");
  });
});

describe("saved on the device", () => {
  beforeEach(() => {
    store.clear();
  });

  it("a new plan or mark wins over one made while the clock was ahead", () => {
    vi.useFakeTimers();
    vi.setSystemTime(9_000_000_000_000);
    startKhatm("2027-02-08");
    markJuz(1, true);
    const old = getKhatm();
    vi.setSystemTime(1_800_000_000_000);
    markJuz(1, false);
    const unmarked = getKhatm();
    startKhatm("2027-03-08");
    const fresh = getKhatm();
    vi.useRealTimers();
    expect(isDone(mergeKhatm(old, unmarked) as KhatmPlan, 1)).toBeFalsy();
    expect(mergeKhatm(old, fresh)?.id).toBe(fresh?.id);
  });

  it("starts, marks, ends and survives junk", () => {
    expect(getKhatm()).toBeNull();
    startKhatm("2027-02-08");
    markJuz(1, true);
    expect(getKhatm() && isDone(getKhatm() as KhatmPlan, 1)).toBeTruthy();
    endKhatm();
    expect(getKhatm()).toBeNull();
    startKhatm("2027-02-08", MANZIL_DAYS);
    expect(planLength(getKhatm() as KhatmPlan)).toBe(7);
    localStorage.setItem("mindfulverse.khatm.v1", "{bad json");
    expect(getKhatm()).toBeNull();
  });
});

describe(hijriDate, () => {
  const umalqura = (day: string) =>
    new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "numeric",
      timeZone: "UTC",
      year: "numeric",
    })
      .formatToParts(new Date(`${day}T00:00:00Z`))
      .filter((p) => p.type !== "literal" && p.type !== "era")
      .map((p) => Number(p.value));

  it("gives the Umm al-Qura date with our own month names", () => {
    expect(umalqura("2026-12-14")).toStrictEqual([7, 5, 1448]);
    expect(hijriDate("2026-12-14")).toBe("5 Rajab 1448");
    expect(hijriDate("2027-03-20")).toBe("12 Shawwal 1448");
  });

  it("names the start of Ramadan", () => {
    expect(umalqura("2027-02-08")).toStrictEqual([9, 1, 1448]);
    expect(hijriDate("2027-02-08")).toBe("Start of Ramadan, 1 Ramadan 1448");
    expect(hijriDate("2027-02-09")).toBe("2 Ramadan 1448");
  });

  it("crosses the Hijri year", () => {
    expect(hijriDate("2027-06-05")).toBe("30 Dhu al-Hijjah 1448");
    expect(hijriDate("2027-06-06")).toBe("1 Muharram 1449");
  });
});
