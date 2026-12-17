import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
  removeItem: (k: string) => void store.delete(k),
  setItem: (k: string, v: string) => void store.set(k, v),
});

import {
  clearDrafts,
  readSurahReflectionDraft,
  SURAH_REFLECTION_DRAFT_PREFIX,
  writeSurahReflectionDraft,
} from "./drafts";
import { EMPTY_SURAH_REFLECTION } from "./surahReflection";

const typed = { more: "words", passage: "1-5", why: "because" };

describe("a surah's closing reflection", () => {
  beforeEach(() => store.clear());

  it("comes back for its own surah only", () => {
    writeSurahReflectionDraft(18, typed);
    expect(readSurahReflectionDraft(18)).toStrictEqual(typed);
    expect(readSurahReflectionDraft(19)).toStrictEqual(EMPTY_SURAH_REFLECTION);
  });

  it("leaves nothing once kept, or for the next person", () => {
    writeSurahReflectionDraft(18, typed);
    writeSurahReflectionDraft(18, EMPTY_SURAH_REFLECTION);
    expect(store.size).toBe(0);
    writeSurahReflectionDraft(18, typed);
    clearDrafts();
    expect(store.size).toBe(0);
  });

  it("survives unreadable text", () => {
    store.set(`${SURAH_REFLECTION_DRAFT_PREFIX}18`, "{bad");
    expect(readSurahReflectionDraft(18)).toStrictEqual(EMPTY_SURAH_REFLECTION);
  });
});
