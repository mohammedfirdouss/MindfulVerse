import { describe, it, expect } from "vitest";

import { setDone, startPlan } from "../khatm";
import type { JournalEntry, LocalProgress } from "../types";
import {
  adoptEntries,
  mergeJournal,
  mergeProgress,
  rowToEntry,
  entryToRow,
  pruneTombstones,
} from "./merge";
import type { RemoteJournalRow } from "./merge";

const e = (id: string, createdAt: number): JournalEntry => ({
  body: "b",
  context: { kind: "free" },
  createdAt,
  id,
  prompt: "p",
});
const r = (
  id: string,
  created_at: number,
  deleted_at: number | null = null
): RemoteJournalRow => ({
  body: "b",
  context_kind: "free",
  context_ref: null,
  created_at,
  deleted_at,
  id,
  prompt: "p",
});

describe(mergeJournal, () => {
  it("unions local-only and remote-only entries", () => {
    const res = mergeJournal([e("a", 1)], [], [r("b", 2)]);
    expect(res.entries.map((x) => x.id)).toStrictEqual(["b", "a"]); // newest first
    expect(res.toInsert.map((x) => x.id)).toStrictEqual(["a"]);
    expect(res.toDelete).toStrictEqual([]);
  });

  it("is idempotent when states match", () => {
    const res = mergeJournal([e("a", 1)], [], [r("a", 1)]);
    expect(res.entries).toHaveLength(1);
    expect(res.toInsert).toStrictEqual([]);
    expect(res.toDelete).toStrictEqual([]);
  });

  it("remote soft-delete removes local entry and keeps a tombstone", () => {
    const res = mergeJournal([e("a", 1)], [], [r("a", 1, 99)]);
    expect(res.entries).toStrictEqual([]);
    expect(res.tombstones).toStrictEqual([{ deletedAt: 99, id: "a" }]);
    expect(res.toDelete).toStrictEqual([]);
  });

  it("local tombstone schedules remote soft-delete and never resurrects", () => {
    const res = mergeJournal([], [{ deletedAt: 5, id: "a" }], [r("a", 1)]);
    expect(res.entries).toStrictEqual([]);
    expect(res.toDelete).toStrictEqual(["a"]);
  });

  it("tombstone for an already-deleted remote row pushes nothing", () => {
    const res = mergeJournal([], [{ deletedAt: 5, id: "a" }], [r("a", 1, 5)]);
    expect(res.toDelete).toStrictEqual([]);
  });
});

describe("an account date sent as text", () => {
  it("becomes a number", () => {
    const row = {
      ...entryToRow(e("a", 7)),
      created_at: "7" as unknown as number,
      deleted_at: null,
    };
    expect(rowToEntry(row).createdAt).toBe(7);
  });
});

describe("a deleted entry still on this device", () => {
  it("is never pushed to the account", () => {
    const res = mergeJournal([e("a", 1)], [{ deletedAt: 5, id: "a" }], []);
    expect(res.toInsert).toStrictEqual([]);
    expect(res.entries).toStrictEqual([]);
  });
});

describe(adoptEntries, () => {
  const ids = () => {
    let n = 0;
    return () => `new-${++n}`;
  };

  it("gives every entry the account does not hold a fresh id", () => {
    const res = adoptEntries([e("a", 1), e("b", 2)], [r("b", 2)], ids());
    expect(res.entries.map((x) => x.id)).toStrictEqual(["new-1", "b"]);
    expect([...res.idMap]).toStrictEqual([["a", "new-1"]]);
  });

  it("points follow-up answers at the new id of their entry", () => {
    const answer: JournalEntry = {
      ...e("ans", 5),
      context: { kind: "followup", ref: "a" },
    };
    const res = adoptEntries([e("a", 1), answer], [], ids());
    expect(res.entries[1].context).toStrictEqual({
      kind: "followup",
      ref: "new-1",
    });
  });

  it("leaves verse and session refs alone", () => {
    const entry: JournalEntry = {
      ...e("a", 1),
      context: { kind: "tadabbur", ref: "2:255" },
    };
    const res = adoptEntries([entry], [], ids());
    expect(res.entries[0].context).toStrictEqual({
      kind: "tadabbur",
      ref: "2:255",
    });
  });

  it("reuses the id of an account row with the same time, prompt and body", () => {
    const res = adoptEntries([e("a", 7)], [r("mine", 7)], ids());
    expect(res.entries.map((x) => x.id)).toStrictEqual(["mine"]);
  });

  it("drops a local copy of an entry the device already holds", () => {
    const res = adoptEntries([e("mine", 7), e("a", 7)], [r("mine", 7)], ids());
    expect(res.entries.map((x) => x.id)).toStrictEqual(["mine"]);
  });
});

describe("mergeProgress and the Khatm plan", () => {
  const empty: LocalProgress = {
    khatm: null,
    lastRead: null,
    sessionProgress: {},
    surahTadabbur: {},
    visits: [],
  };

  it("keeps a plan only one side has, and merges marks when both do", () => {
    const plan = startPlan("2027-02-08", 1);
    expect(mergeProgress({ ...empty, khatm: plan }, empty).khatm).toStrictEqual(
      plan
    );
    expect(mergeProgress(empty, { ...empty, khatm: plan }).khatm).toStrictEqual(
      plan
    );
    const phone = setDone(plan, 1, true, 5);
    const web = setDone(plan, 2, true, 6);
    const merged = mergeProgress(
      { ...empty, khatm: phone },
      { ...empty, khatm: web }
    );
    expect(Object.keys(merged.khatm?.juz ?? {}).sort()).toStrictEqual([
      "1",
      "2",
    ]);
  });

  it("treats a remote row from before Khatm as having no plan", () => {
    const plan = startPlan("2027-02-08", 1);
    const old = { ...empty } as Partial<LocalProgress>;
    delete old.khatm;
    expect(
      mergeProgress({ ...empty, khatm: plan }, old as LocalProgress).khatm
    ).toStrictEqual(plan);
  });

  it("keeps the later tadabbur mark when both sides are on the same verse", () => {
    const older = {
      ...empty,
      surahTadabbur: { "2": { ayah: 7, updatedAt: 1 } },
    };
    const newer = {
      ...empty,
      surahTadabbur: { "2": { ayah: 7, updatedAt: 9 } },
    };
    expect(mergeProgress(older, newer).surahTadabbur["2"]).toStrictEqual({
      ayah: 7,
      updatedAt: 9,
    });
    expect(mergeProgress(newer, older).surahTadabbur["2"]).toStrictEqual({
      ayah: 7,
      updatedAt: 9,
    });
  });

  it("settles a last-read tie the same way from either side", () => {
    const a = { ...empty, lastRead: { at: 50, ayah: 3, surah: 2 } };
    const b = { ...empty, lastRead: { at: 50, ayah: 1, surah: 18 } };
    const c = { ...empty, lastRead: { at: 50, ayah: 9, surah: 18 } };
    expect(mergeProgress(a, b).lastRead).toStrictEqual(b.lastRead);
    expect(mergeProgress(b, a).lastRead).toStrictEqual(b.lastRead);
    expect(mergeProgress(b, c).lastRead).toStrictEqual(c.lastRead);
    expect(mergeProgress(c, b).lastRead).toStrictEqual(c.lastRead);
  });
});

describe(mergeProgress, () => {
  const base: LocalProgress = {
    khatm: null,
    lastRead: { at: 100, ayah: 5, surah: 2 },
    sessionProgress: { s1: { step: 2 } },
    surahTadabbur: { "2": { ayah: 10, updatedAt: 100 } },
    visits: ["2026-09-14"],
  };

  it("returns local when remote is null", () => {
    expect(mergeProgress(base, null)).toStrictEqual(base);
  });

  it("unions visits, sorted, capped at 366", () => {
    const remote = { ...base, visits: ["2026-09-13", "2026-09-14"] };
    expect(mergeProgress(base, remote).visits).toStrictEqual([
      "2026-09-13",
      "2026-09-14",
    ]);
    const many = Array.from({ length: 400 }, (_, i) =>
      new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)
    );
    expect(
      mergeProgress({ ...base, visits: many }, remote).visits
    ).toHaveLength(366);
  });

  it("takes max step per session; earliest completedAt wins", () => {
    const remote = {
      ...base,
      sessionProgress: { s1: { completedAt: 50, step: 5 }, s2: { step: 1 } },
    };
    const m = mergeProgress(
      { ...base, sessionProgress: { s1: { completedAt: 80, step: 2 } } },
      remote
    );
    expect(m.sessionProgress).toStrictEqual({
      s1: { completedAt: 50, step: 5 },
      s2: { step: 1 },
    });
  });

  it("takes max ayah per surah and latest lastRead", () => {
    const remote = {
      ...base,
      lastRead: { at: 200, ayah: 1, surah: 4 },
      surahTadabbur: {
        "2": { ayah: 20, updatedAt: 90 },
        "3": { ayah: 1, updatedAt: 1 },
      },
    };
    const m = mergeProgress(base, remote);
    expect(m.surahTadabbur["2"]).toStrictEqual({ ayah: 20, updatedAt: 100 });
    expect(m.surahTadabbur["3"]).toStrictEqual({ ayah: 1, updatedAt: 1 });
    expect(m.lastRead).toStrictEqual({ at: 200, ayah: 1, surah: 4 });
  });

  it("keeps the furthest ayah and the latest time per surah", () => {
    const local = {
      ...base,
      surahTadabbur: { "2": { ayah: 4, updatedAt: 300 } },
    };
    const remote = {
      ...base,
      surahTadabbur: { "2": { ayah: 20, updatedAt: 90 } },
    };
    expect(mergeProgress(local, remote).surahTadabbur["2"]).toStrictEqual({
      ayah: 20,
      updatedAt: 300,
    });
    expect(mergeProgress(remote, local).surahTadabbur["2"]).toStrictEqual({
      ayah: 20,
      updatedAt: 300,
    });
  });
});

describe("row mapping", () => {
  it("round-trips entry -> row -> entry", () => {
    const entry: JournalEntry = {
      body: "t",
      context: { kind: "session", ref: "patience" },
      createdAt: 7,
      id: "x",
      prompt: "q",
    };
    expect(
      rowToEntry({ ...entryToRow(entry), deleted_at: null })
    ).toStrictEqual(entry);
  });

  it("omits context when kind is null", () => {
    expect(rowToEntry(r("a", 1)).context).toStrictEqual({ kind: "free" });
    const noCtx = { ...r("a", 1), context_kind: null };
    expect(rowToEntry(noCtx).context).toBeUndefined();
  });
});

describe(pruneTombstones, () => {
  const NOW = 1_000_000_000_000;
  const OLD = NOW - 91 * 24 * 60 * 60 * 1000;
  const RECENT = NOW - 10 * 24 * 60 * 60 * 1000;

  it("keeps tombstones younger than the 90-day TTL, even when confirmed", () => {
    const kept = pruneTombstones(
      [{ deletedAt: RECENT, id: "a" }],
      [r("a", 1, 5)],
      { fullPull: true, now: NOW }
    );
    expect(kept.map((t) => t.id)).toStrictEqual(["a"]);
  });

  it("drops an old tombstone whose remote row carries deleted_at", () => {
    expect(
      pruneTombstones([{ deletedAt: OLD, id: "a" }], [r("a", 1, 5)], {
        fullPull: true,
        now: NOW,
      })
    ).toStrictEqual([]);
  });

  it("drops an old tombstone absent from a full pull", () => {
    expect(
      pruneTombstones([{ deletedAt: OLD, id: "a" }], [r("b", 1)], {
        fullPull: true,
        now: NOW,
      })
    ).toStrictEqual([]);
  });

  it("keeps an old tombstone absent from a PARTIAL pull (unconfirmed)", () => {
    const kept = pruneTombstones([{ deletedAt: OLD, id: "a" }], [r("b", 1)], {
      fullPull: false,
      now: NOW,
    });
    expect(kept.map((t) => t.id)).toStrictEqual(["a"]);
  });

  it("keeps an old tombstone whose remote row is still alive (delete not pushed yet)", () => {
    const kept = pruneTombstones(
      [{ deletedAt: OLD, id: "a" }],
      [r("a", 1, null)],
      { fullPull: true, now: NOW }
    );
    expect(kept.map((t) => t.id)).toStrictEqual(["a"]);
  });
});
