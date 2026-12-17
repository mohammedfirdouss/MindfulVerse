// Progress writes: skipped when nothing changed, silent when storage fails.
import { describe, it, expect, beforeEach, vi } from "vitest";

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
  getSurahTadabbur,
  latestSurahTadabbur,
  recordLastRead,
  recordSessionComplete,
  recordSessionStep,
  recordSurahTadabbur,
  recordVisit,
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
    expect(getSurahTadabbur(2)?.updatedAt).toBeGreaterThan(9_000_000_000_000);
  });

  it("follows the surah pondered most recently, even an earlier ayah", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    recordSurahTadabbur(2, 10);
    vi.setSystemTime(2000);
    recordSurahTadabbur(3, 7);
    vi.setSystemTime(3000);
    recordSurahTadabbur(2, 4);
    vi.useRealTimers();
    expect(latestSurahTadabbur()).toStrictEqual({ ayah: 10, surah: 2 });
  });

  it("keeps the furthest ayah while refreshing the time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    recordSurahTadabbur(2, 10);
    vi.setSystemTime(2000);
    recordSurahTadabbur(2, 4);
    vi.useRealTimers();
    expect(getSurahTadabbur(2)).toStrictEqual({ ayah: 10, updatedAt: 2000 });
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
