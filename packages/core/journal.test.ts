// The journal-saved notification across hosts: a browser window (fires) and a
// React Native-style window with no dispatchEvent (must save without throwing).
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const store = new Map<string, string>();
/** A key whose writes throw, as when storage is full. */
let failKey: string | null = null;
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  removeItem: (k: string) => void store.delete(k),
  setItem: (k: string, v: string) => {
    if (k === failKey) {
      throw new Error("quota exceeded");
    }
    store.set(k, v);
  },
});

import {
  addEntry,
  clearJournal,
  deleteEntry,
  getEntries,
  getTombstones,
  JOURNAL_SAVED_EVENT,
  onEntryAdded,
  replaceAll,
} from "./journal";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

beforeEach(() => {
  store.clear();
  failKey = null;
});
afterEach(() => void vi.stubGlobal("window", undefined));

describe("addEntry saved notification", () => {
  it("dispatches the saved event on a window that is an EventTarget", () => {
    const target = new EventTarget();
    const seen: string[] = [];
    target.addEventListener(JOURNAL_SAVED_EVENT, (e) => seen.push(e.type));
    vi.stubGlobal("window", target);
    addEntry({ body: "b", prompt: "p" });
    expect(seen).toStrictEqual([JOURNAL_SAVED_EVENT]);
  });

  it("saves without throwing where window has no dispatchEvent (React Native)", () => {
    vi.stubGlobal("window", {});
    const entry = addEntry({ body: "b", prompt: "p" });
    expect(getEntries().map((e) => e.id)).toStrictEqual([entry.id]);
  });
});

describe(onEntryAdded, () => {
  it("tells listeners about each kept entry until unsubscribed", () => {
    vi.stubGlobal("window", {});
    const seen: string[] = [];
    const off = onEntryAdded((e) => seen.push(e.id));
    const first = addEntry({ body: "b", prompt: "p" });
    off();
    addEntry({ body: "b", prompt: "p" });
    expect(seen).toStrictEqual([first.id]);
  });

  it("keeps the entry when a listener throws", () => {
    vi.stubGlobal("window", {});
    const off = onEntryAdded(() => {
      throw new Error("listener failed");
    });
    try {
      const entry = addEntry({ body: "b", prompt: "p" });
      expect(getEntries().map((e) => e.id)).toStrictEqual([entry.id]);
    } finally {
      off();
    }
  });
});

describe("addEntry id", () => {
  it("still saves where crypto.randomUUID is missing", () => {
    const realCrypto = globalThis.crypto;
    vi.stubGlobal("crypto", {});
    try {
      const entry = addEntry({ body: "b", prompt: "p" });
      expect(entry.id).toMatch(UUID_PATTERN);
      expect(getEntries().map((e) => e.id)).toStrictEqual([entry.id]);
    } finally {
      vi.stubGlobal("crypto", realCrypto);
    }
  });
});

describe(deleteEntry, () => {
  it("keeps the entry when the tombstone cannot be written", () => {
    const entry = addEntry({ body: "b", prompt: "p" });
    failKey = "mindfulverse.journal.deleted.v1";
    expect(() => deleteEntry(entry.id)).toThrow("quota exceeded");
    expect(getEntries().map((e) => e.id)).toStrictEqual([entry.id]);
    expect(getTombstones()).toStrictEqual([]);
  });
});

describe("a journal that cannot be read", () => {
  const KEY = "mindfulverse.journal.v1";
  const ASIDE = "mindfulverse.journal.unreadable.v1";
  const CUT_OFF = '[{"id":"a","createdAt":1,"prompt":"p","body":"years of wr';

  it.each([CUT_OFF, "null", "{}", '"text"'])("reads %s as empty", (raw) => {
    store.set(KEY, raw);
    expect(getEntries()).toStrictEqual([]);
    expect(store.get(KEY)).toBe(raw);
  });

  it("sets the old text aside before a new entry replaces it", () => {
    store.set(KEY, CUT_OFF);
    const entry = addEntry({ body: "new", prompt: "p" });
    expect(store.get(ASIDE)).toBe(CUT_OFF);
    expect(getEntries().map((e) => e.id)).toStrictEqual([entry.id]);
  });

  it("sets it aside before sync writes too", () => {
    store.set(KEY, CUT_OFF);
    replaceAll([], []);
    expect(store.get(ASIDE)).toBe(CUT_OFF);
  });

  it("leaves the journal alone when the copy cannot be kept", () => {
    store.set(KEY, CUT_OFF);
    failKey = ASIDE;
    expect(() => addEntry({ body: "new", prompt: "p" })).toThrow(
      "quota exceeded"
    );
    expect(store.get(KEY)).toBe(CUT_OFF);
  });

  it("keeps every damaged copy, and the same one only once", () => {
    for (const raw of [CUT_OFF, "[broken", CUT_OFF]) {
      store.set(KEY, raw);
      addEntry({ body: "new", prompt: "p" });
    }
    expect(store.get(ASIDE)).toBe(CUT_OFF);
    expect(store.get(`${ASIDE}.2`)).toBe("[broken");
    expect(store.has(`${ASIDE}.3`)).toBeFalsy();
  });

  it("still shows the good entries beside a damaged one", () => {
    const good = { body: "kept", createdAt: 2, id: "good", prompt: "p" };
    const raw = JSON.stringify([null, { body: "no id" }, good]);
    store.set(KEY, raw);
    expect(getEntries()).toStrictEqual([good]);
    addEntry({ body: "new", prompt: "p" });
    expect(getEntries()).toHaveLength(2);
    expect(store.get(ASIDE)).toBe(raw);
  });

  it.each([
    { kind: "tadabbur", ref: 5 },
    { kind: "session", ref: {} },
    { ref: "1:1" },
    "text",
  ])("keeps the words of an entry with a damaged context: %j", (context) => {
    const words = { body: "kept", createdAt: 2, id: "good", prompt: "p" };
    const raw = JSON.stringify([{ ...words, context }]);
    store.set(KEY, raw);
    expect(getEntries()).toStrictEqual([words]);
    addEntry({ body: "new", prompt: "p" });
    expect(store.get(ASIDE)).toBe(raw);
  });

  it("sets nothing aside for a healthy journal", () => {
    addEntry({ body: "one", prompt: "p" });
    addEntry({ body: "two", prompt: "p" });
    expect([...store.keys()].filter((k) => k.startsWith(ASIDE))).toStrictEqual(
      []
    );
  });

  it("removes the copies when the journal is cleared", () => {
    for (const raw of [CUT_OFF, "[broken"]) {
      store.set(KEY, raw);
      addEntry({ body: "new", prompt: "p" });
    }
    clearJournal();
    expect(
      [...store.keys()].filter((k) => k.startsWith("mindfulverse.journal"))
    ).toStrictEqual([]);
  });

  it("ignores damaged deletion markers", () => {
    store.set("mindfulverse.journal.deleted.v1", "null");
    expect(getTombstones()).toStrictEqual([]);
    store.set(
      "mindfulverse.journal.deleted.v1",
      JSON.stringify([null, { deletedAt: 1, id: "x" }])
    );
    expect(getTombstones()).toStrictEqual([{ deletedAt: 1, id: "x" }]);
  });
});
