// vitest with jsdom-like localStorage: run in "node" env with a tiny stub.
import { describe, it, expect, beforeEach, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  removeItem: (k: string) => void store.delete(k),
  setItem: (k: string, v: string) => void store.set(k, v),
});

import {
  addEntry,
  deleteEntry,
  getEntries,
  getTombstones,
  replaceAll,
} from "./journal";
import {
  markJournalDirty,
  isDirty,
  clearDirty,
  dirtyGeneration,
  onDirty,
} from "./syncFlags";

beforeEach(() => {
  store.clear();
  clearDirty();
});

describe("syncFlags", () => {
  it("starts clean, marks dirty, clears", () => {
    expect(isDirty()).toBeFalsy();
    markJournalDirty();
    expect(isDirty()).toBeTruthy();
    clearDirty();
    expect(isDirty()).toBeFalsy();
  });

  it("notifies the registered listener on mark", () => {
    const cb = vi.fn();
    onDirty(cb);
    markJournalDirty();
    expect(cb).toHaveBeenCalledOnce();
  });

  it("only clears for a generation nothing has been marked since", () => {
    markJournalDirty();
    const atStart = dirtyGeneration();
    markJournalDirty(); // a write lands while the pass runs
    clearDirty(atStart);
    expect(isDirty()).toBeTruthy();
    clearDirty(dirtyGeneration());
    expect(isDirty()).toBeFalsy();
  });
});

describe("journal tombstones", () => {
  it("deleteEntry records a tombstone", () => {
    const e = addEntry({ body: "b", prompt: "p" });
    deleteEntry(e.id);
    expect(getEntries()).toStrictEqual([]);
    expect(getTombstones().map((t) => t.id)).toStrictEqual([e.id]);
  });

  it("replaceAll swaps state without marking dirty", () => {
    clearDirty();
    replaceAll([{ body: "b", createdAt: 1, id: "z", prompt: "" }], []);
    expect(getEntries()).toHaveLength(1);
    expect(isDirty()).toBeFalsy();
  });

  it("addEntry marks dirty", () => {
    addEntry({ body: "b", prompt: "p" });
    expect(isDirty()).toBeTruthy();
  });
});
