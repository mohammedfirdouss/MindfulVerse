import { afterEach, describe, expect, it, vi } from "vitest";

import { getTafsirChoice, saveTafsirChoice } from "./tafsirChoice";

function fakeStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe(getTafsirChoice, () => {
  it("starts on Ibn Kathir and remembers as-Sa'di", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    expect(getTafsirChoice()).toBe("ibn-kathir");
    saveTafsirChoice("saadi");
    expect(getTafsirChoice()).toBe("saadi");
    saveTafsirChoice("ibn-kathir");
    expect(getTafsirChoice()).toBe("ibn-kathir");
  });

  it("falls back to Ibn Kathir when storage is blocked", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => saveTafsirChoice("saadi")).not.toThrow();
    expect(getTafsirChoice()).toBe("ibn-kathir");
  });
});
