import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
let blocked = false;
vi.stubGlobal("localStorage", {
  getItem: (k: string) => {
    if (blocked) {
      throw new Error("blocked");
    }
    return store.get(k) ?? null;
  },
  removeItem: (k: string) => void store.delete(k),
  setItem: (k: string, v: string) => {
    if (blocked) {
      throw new Error("full");
    }
    store.set(k, v);
  },
});

import { EMPTY_REFLECTION } from "./reflectionPrompts";
import {
  loadTadabburDrafts,
  parseTadabburDrafts,
  saveTadabburDraft,
  tadabburDraftKey,
} from "./tadabburDrafts";

const empty = EMPTY_REFLECTION;
const d = {
  ...empty,
  action: "call mum",
  feelings: ["Hopeful", "Moved"],
  takeaway: "patience",
};

describe("tadabbur drafts", () => {
  beforeEach(() => {
    store.clear();
  });
  afterEach(() => {
    blocked = false;
  });

  it("keys drafts per surah", () => {
    expect(tadabburDraftKey(2)).toBe("mindfulverse.tadabburDrafts.v1:2");
  });

  it("round-trips and keeps other verses", () => {
    saveTadabburDraft(1, "1:1", d);
    saveTadabburDraft(1, "1:2", { ...empty, reminder: "mercy" });
    expect(loadTadabburDrafts(1)).toStrictEqual({
      "1:1": d,
      "1:2": { ...empty, reminder: "mercy" },
    });
    expect(loadTadabburDrafts(2)).toStrictEqual({});
  });

  it("keeps a feelings-only draft", () => {
    saveTadabburDraft(1, "1:1", { ...empty, feelings: ["Grateful"] });
    expect(loadTadabburDrafts(1)["1:1"]?.feelings).toStrictEqual(["Grateful"]);
  });

  it("clears an emptied draft, and the key when none remain", () => {
    saveTadabburDraft(1, "1:1", d);
    saveTadabburDraft(1, "1:1", empty);
    expect(store.size).toBe(0);
  });

  it("resumes an old { lessons, stirs, action } draft in the new shape", () => {
    store.set(
      tadabburDraftKey(90),
      JSON.stringify({ "90:3": { action: "c", lessons: "a", stirs: "b" } })
    );
    expect(loadTadabburDrafts(90)).toStrictEqual({
      "90:3": { ...empty, action: "c", reminder: "b", takeaway: "a" },
    });
  });

  it("ignores corrupt or malformed storage", () => {
    expect(parseTadabburDrafts("{nope")).toStrictEqual({});
    expect(parseTadabburDrafts("[1]")).toStrictEqual({});
    expect(parseTadabburDrafts(null)).toStrictEqual({});
    expect(
      parseTadabburDrafts(
        JSON.stringify({
          "1:1": { lessons: 3, stirs: "x" },
          "1:2": "s",
          "1:3": {},
          "1:4": 5,
        })
      )
    ).toStrictEqual({ "1:1": { ...empty, reminder: "x" } });
  });

  it("never throws when storage does, or is missing", () => {
    blocked = true;
    expect(loadTadabburDrafts(1)).toStrictEqual({});
    expect(() => saveTadabburDraft(1, "1:1", d)).not.toThrow();
    const real = globalThis.localStorage;
    vi.stubGlobal("localStorage", undefined);
    expect(loadTadabburDrafts(1)).toStrictEqual({});
    expect(() => saveTadabburDraft(1, "1:1", d)).not.toThrow();
    vi.stubGlobal("localStorage", real);
  });
});
