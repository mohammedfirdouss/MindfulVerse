// Progress writes: skipped when nothing changed, silent when storage fails.
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";

const store = new Map<string, string>();
let blocked = false;
const guard = () => {
  if (blocked) {
    throw new Error("storage blocked");
  }
};
vi.stubGlobal("localStorage", {
  getItem: (k: string) => {
    guard();
    return store.get(k) ?? null;
  },
  removeItem: (k: string) => {
    guard();
    store.delete(k);
  },
  setItem: (k: string, v: string) => {
    guard();
    store.set(k, v);
  },
});

import {
  continueReading,
  clearLocalProgress,
  getLastRead,
  getLocalProgress,
  getSessionProgress,
  latestSurahTadabbur,
  recordLastRead,
  recordSessionComplete,
  recordSessionStep,
  recordSurahTadabbur,
  putSurahAside,
  recordVisit,
  surahMarks,
  surahResumeAyah,
  surahVerses,
  yourSurah,
  replaceLocalProgress,
} from "./progress";
import { clearDirty, isDirty } from "./syncFlags";

beforeEach(() => {
  blocked = false;
  store.clear();
});

describe(recordLastRead, () => {
  it("is newer than a place saved while the clock was ahead", () => {
    vi.useFakeTimers();
    vi.setSystemTime(9_000_000_000_000);
    recordLastRead(2, 255);
    vi.setSystemTime(1_800_000_000_000);
    recordLastRead(3, 1);
    vi.useRealTimers();
    expect(getLastRead()?.at).toBeGreaterThan(9_000_000_000_000);
  });

  it("writes and marks dirty when the place changes", () => {
    recordLastRead(2, 255);
    expect(getLastRead()).toMatchObject({ ayah: 255, surah: 2 });
    expect(isDirty()).toBeTruthy();
  });

  it("does nothing when the surah and ayah are unchanged", () => {
    recordLastRead(2, 255);
    const before = store.get("mindfulverse.lastRead.v1");
    clearDirty();
    vi.useFakeTimers();
    vi.advanceTimersByTime(60_000);
    recordLastRead(2, 255);
    vi.useRealTimers();
    expect(store.get("mindfulverse.lastRead.v1")).toBe(before);
    expect(isDirty()).toBeFalsy();
  });
});

describe(latestSurahTadabbur, () => {
  it("stays newer than a copy saved while the clock was ahead", () => {
    vi.useFakeTimers();
    vi.setSystemTime(9_000_000_000_000);
    recordSurahTadabbur(2, 10);
    vi.setSystemTime(1_800_000_000_000);
    recordSurahTadabbur(2, 11);
    vi.useRealTimers();
    expect(getLocalProgress().surahTadabbur["2"]?.updatedAt).toBeGreaterThan(
      9_000_000_000_000
    );
  });

  it("follows the surah pondered most recently, at the last verse opened", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    recordSurahTadabbur(2, 10);
    vi.setSystemTime(2000);
    recordSurahTadabbur(3, 7);
    vi.setSystemTime(3000);
    recordSurahTadabbur(2, 4);
    vi.useRealTimers();
    expect(latestSurahTadabbur()).toStrictEqual({ ayah: 4, surah: 2 });
  });

  it("says the verse last opened, not the furthest", () => {
    recordSurahTadabbur(2, 30);
    recordSurahTadabbur(2, 10);
    expect(surahVerses()).toStrictEqual(new Map([[2, 10]]));
  });

  it("keeps the furthest ayah while refreshing the time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    recordSurahTadabbur(2, 10);
    vi.setSystemTime(2000);
    recordSurahTadabbur(2, 4);
    vi.useRealTimers();
    expect(getLocalProgress().surahTadabbur["2"]).toStrictEqual({
      ayah: 10,
      updatedAt: 2000,
    });
  });
});

describe(yourSurah, () => {
  const DAY = 86_400_000;
  const START = 1_800_000_000_000;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("goes once the surah is finished, back to the one before", () => {
    recordSurahTadabbur(18, 40);
    vi.setSystemTime(START + 1000);
    recordSurahTadabbur(103, 3);
    expect(yourSurah()).toStrictEqual({ ayah: 3, surah: 103 });
    recordSurahTadabbur(103, 3, true);
    expect(yourSurah()).toStrictEqual({ ayah: 40, surah: 18 });
    expect(surahResumeAyah(103)).toBeNull();
    recordSurahTadabbur(103, 2);
    expect(yourSurah()).toStrictEqual({ ayah: 2, surah: 103 });
  });

  it("goes after 30 days away, but the surah can still be resumed", () => {
    recordSurahTadabbur(18, 40);
    vi.setSystemTime(START + 30 * DAY);
    expect(yourSurah()).not.toBeNull();
    vi.setSystemTime(START + 30 * DAY + 1);
    expect(yourSurah()).toBeNull();
    expect(latestSurahTadabbur()).toStrictEqual({ ayah: 40, surah: 18 });
    expect(surahResumeAyah(18)).toBe(40);
  });

  it("stays away after Not now until the surah is pondered again", () => {
    recordSurahTadabbur(2, 5);
    vi.setSystemTime(START + 1000);
    recordSurahTadabbur(18, 40);
    putSurahAside(18);
    expect(yourSurah()).toBeNull();
    expect(latestSurahTadabbur()).toStrictEqual({ ayah: 40, surah: 18 });
    recordSurahTadabbur(18, 41);
    expect(yourSurah()).toStrictEqual({ ayah: 41, surah: 18 });
  });

  it("follows another device once it moves the surah on", () => {
    recordSurahTadabbur(18, 40);
    putSurahAside(18);
    const progress = getLocalProgress();
    replaceLocalProgress(progress);
    expect(yourSurah()).toBeNull();
    replaceLocalProgress({
      ...progress,
      surahTadabbur: { "18": { ayah: 60, updatedAt: START + 5 } },
    });
    expect(yourSurah()).toStrictEqual({ ayah: 60, surah: 18 });
  });

  it("treats a surah the account has to the last verse as finished", () => {
    replaceLocalProgress({
      ...getLocalProgress(),
      surahTadabbur: { "18": { ayah: 110, updatedAt: START } },
    });
    expect(yourSurah()).toBeNull();
  });
});

describe(recordSessionStep, () => {
  it("keeps the furthest step when going back", () => {
    recordSessionStep("s", 3);
    recordSessionStep("s", 1);
    expect(getSessionProgress("s")).toStrictEqual({ step: 3 });
  });
});

describe("blocked storage", () => {
  it("never throws from a progress read or write", () => {
    blocked = true;
    expect(() => {
      recordVisit();
      recordSessionStep("s", 1);
      recordSessionComplete("s");
      recordSurahTadabbur(2, 5);
      recordLastRead(2, 5);
      replaceLocalProgress({
        khatm: null,
        lastRead: { at: 1, ayah: 1, surah: 1 },
        sessionProgress: {},
        surahTadabbur: {},
        visits: ["2026-01-01"],
      });
      clearLocalProgress();
    }).not.toThrow();
    expect(getLocalProgress()).toStrictEqual({
      khatm: null,
      lastRead: null,
      sessionProgress: {},
      surahTadabbur: {},
      visits: [],
    });
  });
});

describe(continueReading, () => {
  it("names the surah and verse", () => {
    expect(continueReading({ ayah: 254, surah: 2 }, "Al-Baqarah")).toBe(
      "Continue Al-Baqarah, verse 254"
    );
  });

  it("falls back to the surah number before names load", () => {
    expect(continueReading({ ayah: 7, surah: 18 }, undefined)).toBe(
      "Continue Surah 18, verse 7"
    );
  });
});

describe(surahMarks, () => {
  it("marks nothing before a surah is pondered", () => {
    expect(surahMarks().size).toBe(0);
  });

  it("tells the surah being pondered from others begun and finished", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    recordSurahTadabbur(2, 10);
    vi.setSystemTime(2000);
    recordSurahTadabbur(112, 4, true);
    vi.setSystemTime(3000);
    recordSurahTadabbur(18, 5);
    vi.useRealTimers();
    expect(surahMarks()).toStrictEqual(
      new Map([
        [2, "started"],
        [18, "current"],
        [112, "done"],
      ])
    );
  });

  it("waits for the last verse to be finished", () => {
    recordSurahTadabbur(112, 4);
    expect(surahMarks().get(112)).toBe("current");
  });

  it("doesn't count going back from the last verse as finishing", () => {
    recordSurahTadabbur(112, 4);
    recordSurahTadabbur(112, 3);
    expect(surahMarks().get(112)).toBe("current");
  });

  it("keeps a finished surah finished while it is read again", () => {
    recordSurahTadabbur(112, 4, true);
    recordSurahTadabbur(112, 1);
    recordSurahTadabbur(112, 2);
    putSurahAside(112);
    expect(surahMarks().get(112)).toBe("done");
  });

  it("keeps a surah finished elsewhere finished when read again here", () => {
    replaceLocalProgress({
      ...getLocalProgress(),
      surahTadabbur: { "103": { ayah: 3, updatedAt: 5 } },
    });
    recordSurahTadabbur(103, 1);
    expect(surahMarks().get(103)).toBe("done");
  });

  it("counts a surah finished on another device", () => {
    replaceLocalProgress({
      ...getLocalProgress(),
      surahTadabbur: { "103": { ayah: 3, updatedAt: 5 } },
    });
    expect(surahMarks().get(103)).toBe("done");
  });
});
