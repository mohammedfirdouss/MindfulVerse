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

import { clearDrafts, readIntentionDraft, writeIntentionDraft } from "./drafts";

beforeEach(() => {
  store.clear();
});

describe(readIntentionDraft, () => {
  it("is empty when nothing was typed", () => {
    expect(readIntentionDraft(94)).toBe("");
  });

  it("returns what was typed, per surah", () => {
    writeIntentionDraft(94, "For ease after hardship");
    expect(readIntentionDraft(94)).toBe("For ease after hardship");
    expect(readIntentionDraft(93)).toBe("");
  });

  it("is empty when storage is blocked", () => {
    vi.spyOn(localStorage, "getItem").mockImplementationOnce(() => {
      throw new Error("blocked");
    });
    expect(readIntentionDraft(94)).toBe("");
  });
});

describe(writeIntentionDraft, () => {
  it("removes the draft once it is cleared", () => {
    writeIntentionDraft(94, "For ease");
    writeIntentionDraft(94, "");
    expect(store.size).toBe(0);
  });

  it("is removed with the other drafts", () => {
    writeIntentionDraft(94, "For ease");
    store.set("mindfulverse.theme.v1", "dark");
    clearDrafts();
    expect([...store.keys()]).toStrictEqual(["mindfulverse.theme.v1"]);
  });
});
