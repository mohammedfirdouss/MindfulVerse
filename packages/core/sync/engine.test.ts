// Account-owner guard. Runs in the "node" env with the same localStorage stub
// pattern as syncFlags.test.ts, plus a thenable stub for the backend.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

let currentUserId: string | null = "user-b";
let authCalls = 0;
let serverDown = false;
/** Runs while the pass awaits the progress pull, i.e. mid-push. */
let duringPush: (() => void) | null = null;
/** Runs once the journal pull has its rows, before the pass sees them. */
let duringPull: (() => void) | null = null;

interface Row {
  id: string;
  prompt: string;
  body: string;
  context_kind: string | null;
  context_ref: string | null;
  created_at: number;
  deleted_at?: number | null;
  user_id?: string;
}
/** What the signed-in account already holds remotely. */
let remoteJournal: Row[] = [];
/** Ids taken by some other account: inserting one fails with 23505. */
let foreignIds = new Set<string>();
/** Rows accepted by journal_entries inserts, in order. */
let inserted: Row[] = [];
/** When set, reading the account's progress row fails. */
let progressReadFails = false;
/** Inserts and updates sent to the progress table. */
let progressWrites = 0;
/** The account's progress row, and the last one the engine wrote to it. */
let remoteProgress: Record<string, unknown> | null = null;
let writtenProgress: unknown = null;

const NOT_YOURS = { code: "42501", message: "row-level security" };
/** Like the database: a row without an owner goes to whoever is signed in. */
const refused = (rows: { user_id?: string }[]): boolean =>
  rows.some((r) => (r.user_id ?? currentUserId) !== currentUserId);

const DUPLICATE = { code: "23505", message: "duplicate key value" };

/** Every query builder method chains; awaiting one yields the stubbed result. */
function query(table: string): Record<string, unknown> {
  let result: { data: unknown; error: unknown } = { data: [], error: null };
  const chain: Record<string, unknown> = {
    // oxlint-disable-next-line unicorn/no-thenable -- stands in for the SDK's awaitable builder
    then: (resolve: (v: { data: unknown; error: unknown }) => unknown) =>
      resolve(result),
  };
  for (const m of ["select", "eq", "order", "delete", "limit"]) {
    chain[m] = () => chain;
  }
  chain.update = (row: unknown) => {
    if (table === "progress") {
      progressWrites++;
      writtenProgress = row;
    }
    return chain;
  };
  chain.range = (from: number, to: number) => {
    if (table === "journal_entries") {
      result = { data: remoteJournal.slice(from, to + 1), error: null };
      duringPull?.();
    }
    return chain;
  };
  chain.insert = (rows: Row[]) => {
    if (refused(rows)) {
      result = { data: null, error: NOT_YOURS };
      return chain;
    }
    if (table === "progress") {
      progressWrites++;
    }
    if (table === "journal_entries") {
      const taken = new Set([
        ...foreignIds,
        ...remoteJournal.map((r) => r.id),
        ...inserted.map((r) => r.id),
      ]);
      if (rows.some((r) => taken.has(r.id))) {
        result = { data: null, error: DUPLICATE };
      } else {
        inserted.push(...rows);
      }
    }
    return chain;
  };
  chain.maybeSingle = () => ({
    // oxlint-disable-next-line unicorn/no-thenable -- stands in for the SDK's awaitable builder
    then: (resolve: (v: { data: unknown; error: unknown }) => unknown) => {
      duringPush?.();
      return resolve({
        data: remoteProgress,
        error: progressReadFails ? { message: "read failed" } : null,
      });
    },
  });
  return chain;
}

// Partial fakes: `as never` lets the typed vi.mock accept them.
vi.mock(import("./backend"), () => ({
  backend: {
    currentUser: async () => {
      authCalls++;
      if (serverDown) {
        throw new TypeError("Failed to fetch");
      }
      return currentUserId ? { email: "", id: currentUserId } : null;
    },
    database: async () => ({ from: (table: string) => query(table) }),
  } as never,
}));

import {
  onJoinedCircleChange,
  refreshJoinedCircles,
  setCircleMemberCall,
} from "../circles";
import { readFollowUpDraft, writeFollowUpDraft } from "../drafts";
import {
  dueFollowUp,
  loadFollowUpState,
  saveFollowUpState,
  skipFollowUp,
} from "../followUps";
import { addEntry, deleteEntry, getEntries, getTombstones } from "../journal";
import { startKhatm } from "../khatm";
import { recordVisit, recordLastRead, getLocalProgress } from "../progress";
import { isDirty, onDirty } from "../syncFlags";
import { formatTadabburBody } from "../tadabburBody";
import {
  makeDebounced,
  ownerMismatch,
  getSyncOwner,
  getSyncStatus,
  syncNow,
  resolveOwnerMismatch,
  configureSyncTriggers,
  initSync,
} from "./engine";
import type { SyncTriggers } from "./engine";

const OWNER_KEY = "mindfulverse.sync.owner.v1";
const DIRTY_DEBOUNCE_MS = 3000;
const DAY_MS = 86_400_000;

// Always online; passive triggers never fire (these tests call syncNow directly).
const testTriggers: SyncTriggers = {
  isOnline: () => true,
  onForeground: () => () => {},
  onOnline: () => () => {},
};
configureSyncTriggers(testTriggers);

/** Let a fire-and-forget syncNow() run to completion (all stubs resolve at once). */
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  store.clear();
  currentUserId = "user-b";
  serverDown = false;
  duringPush = null;
  duringPull = null;
  remoteJournal = [];
  foreignIds = new Set();
  inserted = [];
  progressReadFails = false;
  progressWrites = 0;
  remoteProgress = null;
  writtenProgress = null;
});

describe(makeDebounced, () => {
  it("coalesces bursts into one trailing call", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const run = makeDebounced(fn, 3000);
    run();
    run();
    run();
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(fn).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});

describe(ownerMismatch, () => {
  it("is false with no stored owner (first ever sync)", () => {
    expect(ownerMismatch(null, "user-a")).toBeFalsy();
  });

  it("is false for the same account signing back in", () => {
    expect(ownerMismatch("user-a", "user-a")).toBeFalsy();
  });

  it("is true for a different account", () => {
    expect(ownerMismatch("user-a", "user-b")).toBeTruthy();
  });
});

describe("syncNow owner guard", () => {
  it("stamps the owner after a clean pass", async () => {
    await syncNow();
    expect(getSyncOwner()).toBe("user-b");
    expect(getSyncStatus()).toBe("synced");
  });

  it("refuses to touch local data when another account owns it", async () => {
    store.set(OWNER_KEY, "user-a");
    const entry = addEntry({ body: "b", prompt: "p" });
    await syncNow();
    expect(getSyncStatus()).toBe("switched-account");
    expect(getSyncOwner()).toBe("user-a"); // untouched
    expect(getEntries().map((e) => e.id)).toStrictEqual([entry.id]); // nothing pulled/wiped
  });
});

describe(resolveOwnerMismatch, () => {
  it("says so when the server is out of reach, and changes nothing", async () => {
    store.set(OWNER_KEY, "user-a");
    serverDown = true;
    await expect(resolveOwnerMismatch("merge")).resolves.toBeFalsy();
    expect(store.get(OWNER_KEY)).toBe("user-a");
    serverDown = false;
    await expect(resolveOwnerMismatch("merge")).resolves.toBeTruthy();
  });

  it('"merge" keeps local entries and adopts the current account', async () => {
    store.set(OWNER_KEY, "user-a");
    addEntry({ body: "b", prompt: "p" });
    await resolveOwnerMismatch("merge");
    expect(getSyncOwner()).toBe("user-b");
    expect(getEntries().map((e) => e.body)).toStrictEqual(["b"]);
    expect(getSyncStatus()).toBe("synced");
  });

  it('"merge" uploads entries already synced by the other account under new ids', async () => {
    store.set(OWNER_KEY, "user-a");
    const first = addEntry({ body: "one", prompt: "p" });
    const second = addEntry({ body: "two", prompt: "p" });
    // Both ids already belong to user A's rows on the server.
    foreignIds = new Set([first.id, second.id]);

    await resolveOwnerMismatch("merge");

    expect(getSyncStatus()).toBe("synced");
    expect(inserted.map((r) => r.body).sort()).toStrictEqual(["one", "two"]);
    for (const row of inserted) {
      expect(foreignIds.has(row.id)).toBeFalsy();
    }
    // The device now holds exactly what was uploaded.
    expect(
      getEntries()
        .map((e) => e.id)
        .sort()
    ).toStrictEqual(inserted.map((r) => r.id).sort());

    // A later pass has nothing left to retry.
    remoteJournal = inserted.map((r) => ({ ...r, deleted_at: null }));
    inserted = [];
    await syncNow();
    expect(inserted).toStrictEqual([]);
    expect(getSyncStatus()).toBe("synced");
  });

  it('"merge" keeps follow-up answers and skips pointing at their entries', async () => {
    store.set(OWNER_KEY, "user-a");
    const action = addEntry({
      body: formatTadabburBody({ action: "call my mother", reflection: "r" }),
      context: { kind: "tadabbur", ref: "2:83" },
      prompt: "p",
    });
    const answer = addEntry({
      body: "Yes",
      context: { kind: "followup", ref: action.id },
      prompt: "How did it go? (2:83)",
    });
    const skipped = addEntry({
      body: formatTadabburBody({ action: "give charity", reflection: "r" }),
      context: { kind: "tadabbur", ref: "2:271" },
      prompt: "p",
    });
    const skippedAt = new Date(Date.now() + 7 * DAY_MS);
    saveFollowUpState(skipFollowUp(loadFollowUpState(), skipped.id, skippedAt));
    const draft = { answer: "Yes", note: "I gave a little" } as const;
    writeFollowUpDraft(skipped.id, draft);
    foreignIds = new Set([action.id, answer.id, skipped.id]);

    await resolveOwnerMismatch("merge");

    const entries = getEntries();
    const newAction = entries.find((e) => e.context?.ref === "2:83");
    const newAnswer = entries.find((e) => e.context?.kind === "followup");
    const newSkipped = entries.find((e) => e.context?.ref === "2:271");
    expect(newAction?.id).not.toBe(action.id);
    expect(newAnswer?.context?.ref).toBe(newAction?.id);
    expect(
      inserted.find((r) => r.context_kind === "followup")?.context_ref
    ).toBe(newAction?.id);
    expect(loadFollowUpState().skipped).toStrictEqual({
      [newSkipped?.id ?? ""]: skippedAt.getTime(),
    });
    expect(readFollowUpDraft(newSkipped?.id ?? "")).toStrictEqual(draft);
    // Nothing is asked again: one is answered, the other is still skipped.
    const state = { ...loadFollowUpState(), lastActedDay: null };
    expect(
      dueFollowUp(entries, new Date(Date.now() + 8 * DAY_MS), state)
    ).toBeNull();
    // Without the remap the skipped entry would be asked about again.
    expect(
      dueFollowUp(entries, new Date(Date.now() + 8 * DAY_MS), {
        lastActedDay: null,
        skipped: {},
      })?.entry.id
    ).toBe(newSkipped?.id);
  });

  it('"merge" does not duplicate entries the account already holds', async () => {
    store.set(OWNER_KEY, "user-a");
    const entry = addEntry({ body: "same", prompt: "p" });
    // The account has the same reflection under its own id.
    remoteJournal = [
      {
        body: "same",
        context_kind: null,
        context_ref: null,
        created_at: entry.createdAt,
        deleted_at: null,
        id: "account-copy",
        prompt: "p",
      },
    ];
    foreignIds = new Set([entry.id]);

    await resolveOwnerMismatch("merge");

    expect(inserted).toStrictEqual([]);
    expect(getEntries().map((e) => e.id)).toStrictEqual(["account-copy"]);
    expect(getSyncStatus()).toBe("synced");
  });
});

describe("push duplicate keys", () => {
  it("reports a duplicate id that is not in this account as a failure", async () => {
    const entry = addEntry({ body: "b", prompt: "p" });
    foreignIds = new Set([entry.id]);

    await syncNow();

    expect(getSyncStatus()).toBe("error");
    expect(inserted).toStrictEqual([]);
  });

  it("re-keys the entry on the next pass so it does reach the account", async () => {
    const entry = addEntry({ body: "b", prompt: "p" });
    foreignIds = new Set([entry.id]);
    await syncNow();

    await syncNow();

    expect(getSyncStatus()).toBe("synced");
    expect(inserted.map((r) => r.body)).toStrictEqual(["b"]);
    expect(inserted[0].id).not.toBe(entry.id);
    expect(getEntries().map((e) => e.id)).toStrictEqual([inserted[0].id]);
  });

  it('"fresh" clears entries, tombstones and progress, then takes ownership', async () => {
    store.set(OWNER_KEY, "user-a");
    addEntry({ body: "b", prompt: "p" });
    store.set(
      "mindfulverse.journal.deleted.v1",
      JSON.stringify([{ deletedAt: 1, id: "x" }])
    );
    recordVisit();
    recordLastRead(2, 255);

    await resolveOwnerMismatch("fresh");

    expect(getEntries()).toStrictEqual([]);
    expect(getTombstones()).toStrictEqual([]);
    const p = getLocalProgress();
    expect(p.visits).toStrictEqual([]);
    expect(p.lastRead).toBeNull();
    expect(p.sessionProgress).toStrictEqual({});
    expect(p.surahTadabbur).toStrictEqual({});
    expect(getSyncOwner()).toBe("user-b");
  });

  it("does nothing but report signed-out when nobody is signed in", async () => {
    store.set(OWNER_KEY, "user-a");
    currentUserId = null;
    addEntry({ body: "b", prompt: "p" });
    await resolveOwnerMismatch("fresh");
    expect(getSyncStatus()).toBe("signed-out");
    expect(getEntries()).toHaveLength(1);
    expect(getSyncOwner()).toBe("user-a");
  });
});

describe("when the server can't be reached", () => {
  it("keeps syncing on later writes instead of acting signed out", async () => {
    serverDown = true;
    await syncNow();
    expect(getSyncStatus()).toBe("error");
    serverDown = false;

    initSync();
    await settle();
    serverDown = true;
    await syncNow();
    serverDown = false;
    vi.useFakeTimers();
    authCalls = 0;
    addEntry({ body: "b", prompt: "p" });
    await vi.advanceTimersByTimeAsync(DIRTY_DEBOUNCE_MS);
    vi.useRealTimers();
    expect(authCalls).toBe(1);
    expect(getSyncStatus()).toBe("synced");
  });

  it("clears nothing when someone chooses to start fresh", async () => {
    store.set(OWNER_KEY, "user-a");
    addEntry({ body: "b", prompt: "p" });
    serverDown = true;
    await resolveOwnerMismatch("fresh");
    expect(getEntries()).toHaveLength(1);
    expect(getSyncOwner()).toBe("user-a");
  });
});

describe("sync triggers", () => {
  it("reports offline without calling auth when the host says it is offline", async () => {
    configureSyncTriggers({ ...testTriggers, isOnline: () => false });
    authCalls = 0;
    await syncNow();
    expect(getSyncStatus()).toBe("offline");
    expect(authCalls).toBe(0);
    configureSyncTriggers(testTriggers);
  });

  it("initSync runs a pass now, on reconnect and on return to foreground", async () => {
    let fireOnline = () => {};
    let fireForeground = () => {};
    configureSyncTriggers({
      isOnline: () => true,
      onForeground: (cb) => {
        fireForeground = cb;
        return () => {};
      },
      onOnline: (cb) => {
        fireOnline = cb;
        return () => {};
      },
    });
    authCalls = 0;
    initSync();
    await settle();
    expect(authCalls).toBe(1);
    fireOnline();
    await settle();
    expect(authCalls).toBe(2);
    fireForeground();
    await settle();
    expect(authCalls).toBe(3);
    expect(getSyncStatus()).toBe("synced");
    configureSyncTriggers(testTriggers);
  });

  it("initSync removes the old event log", async () => {
    configureSyncTriggers(testTriggers);
    store.set("mindfulverse.events.v1", "[]");
    store.set("mindfulverse.firstSeen.v1", "1");
    store.set("mindfulverse.theme.v1", "dark");
    initSync();
    await settle();
    expect(store.has("mindfulverse.events.v1")).toBeFalsy();
    expect(store.has("mindfulverse.firstSeen.v1")).toBeFalsy();
    expect(store.get("mindfulverse.theme.v1")).toBe("dark");
  });

  it("skips the debounced dirty sync while signed out, until an explicit syncNow", async () => {
    configureSyncTriggers(testTriggers);
    currentUserId = null;
    initSync();
    await settle();
    expect(getSyncStatus()).toBe("signed-out");
    authCalls = 0;

    vi.useFakeTimers();
    addEntry({ body: "b", prompt: "p" });
    await vi.advanceTimersByTimeAsync(DIRTY_DEBOUNCE_MS);
    expect(authCalls).toBe(0);

    currentUserId = "user-b";
    await syncNow(); // what the UI calls after sign-in
    expect(authCalls).toBe(1);
    addEntry({ body: "b2", prompt: "p" });
    await vi.advanceTimersByTimeAsync(DIRTY_DEBOUNCE_MS);
    expect(authCalls).toBe(2);
    vi.useRealTimers();
  });
});

describe("tombstone pruning", () => {
  it("keeps a delete made while the push was in flight", async () => {
    // Old enough to be pruned, so the pass rewrites the tombstone list.
    store.set(
      "mindfulverse.journal.deleted.v1",
      JSON.stringify([{ deletedAt: 1, id: "long-gone" }])
    );
    const entry = addEntry({ body: "b", prompt: "p" });
    duringPush = () => deleteEntry(entry.id);

    await syncNow();

    expect(getTombstones().map((t) => t.id)).toStrictEqual([entry.id]);
    expect(getEntries()).toStrictEqual([]);
  });
});

describe("writes during a running pass", () => {
  it("runs one more pass when syncNow is called mid-pass, so the write is pushed", async () => {
    onDirty(() => {});
    const written: string[] = [];
    duringPush = () => {
      duringPush = null;
      written.push(addEntry({ body: "late", prompt: "p" }).id);
      void syncNow(); // what the debounced dirty sync does
    };

    await syncNow();
    await settle();

    expect(written).toHaveLength(1);
    expect(inserted.map((r) => r.id)).toContain(written[0]);
    expect(isDirty()).toBeFalsy();
  });

  it("still runs the extra pass when the running pass ends early on a push failure", async () => {
    onDirty(() => {});
    const existing = addEntry({ body: "b", prompt: "p" });
    foreignIds = new Set([existing.id]);
    authCalls = 0;
    duringPush = () => {
      duringPush = null;
      addEntry({ body: "late", prompt: "p" });
      void syncNow();
    };

    await syncNow();
    await settle();

    // The rerun re-keys every local entry for this account, so match by body.
    expect(authCalls).toBe(2);
    expect(inserted.map((r) => r.body)).toStrictEqual(
      expect.arrayContaining(["b", "late"])
    );
    expect(inserted).toHaveLength(2);
    expect(getSyncStatus()).toBe("synced");
    expect(isDirty()).toBeFalsy();
  });

  it("keeps the dirty flag for a write made after the pass started", async () => {
    onDirty(() => {});
    duringPush = () => {
      duringPush = null;
      addEntry({ body: "late", prompt: "p" });
    };

    await syncNow();

    expect(isDirty()).toBeTruthy();
  });
});

describe("long journals", () => {
  it("pulls every page, not just the first", async () => {
    remoteJournal = Array.from({ length: 2001 }, (_, i) => ({
      body: "b",
      context_kind: null,
      context_ref: null,
      created_at: i,
      deleted_at: null,
      id: `r${i}`,
      prompt: "p",
    }));
    await syncNow();
    expect(getSyncStatus()).toBe("synced");
    expect(getEntries()).toHaveLength(2001);
  });

  it("pushes every entry across batches, once each", async () => {
    const ids = Array.from(
      { length: 250 },
      () => addEntry({ body: "b", prompt: "p" }).id
    );
    await syncNow();
    expect(inserted).toHaveLength(250);
    expect(new Set(inserted.map((r) => r.id))).toStrictEqual(new Set(ids));
  });
});

describe("a failed progress read", () => {
  it("reports an error and never writes over the account's progress", async () => {
    recordVisit();
    progressReadFails = true;
    await syncNow();
    expect(getSyncStatus()).toBe("error");
    expect(progressWrites).toBe(0);
    expect(isDirty()).toBeTruthy();

    progressReadFails = false;
    await syncNow();
    expect(getSyncStatus()).toBe("synced");
    expect(progressWrites).toBe(1);
  });
});

describe("a damaged journal and sync", () => {
  const KEY = "mindfulverse.journal.v1";
  const ASIDE = "mindfulverse.journal.unreadable.v1";

  it("restores from the account and keeps the damaged copy", async () => {
    remoteJournal = [
      {
        body: "backed up",
        context_kind: null,
        context_ref: null,
        created_at: 1,
        deleted_at: null,
        id: "r",
        prompt: "p",
      },
    ];
    store.set(KEY, "[broken");
    await syncNow();
    expect(getEntries().map((e) => e.body)).toStrictEqual(["backed up"]);
    expect(store.get(ASIDE)).toBe("[broken");
  });

  it('"fresh" leaves nothing of the previous account behind', async () => {
    store.set(OWNER_KEY, "user-a");
    store.set(KEY, "[broken");
    store.set(ASIDE, "[older");
    await resolveOwnerMismatch("fresh");
    expect([...store.values()].join(" ")).not.toMatch(/broken|older/u);
  });
});

describe("unsaved drafts when the account changes", () => {
  const DRAFTS = [
    "mindfulverse.checkinDraft.v1",
    "mindfulverse.tadabburDrafts.v1:2",
    "mindfulverse.tadabburDrafts.v1:114",
    "mindfulverse.sessionDraft.v1:gratitude",
    "mindfulverse.intentionDraft.v1:94",
    "mindfulverse.surahReflectionDraft.v1:94",
    "mindfulverse.followUpDraft.v1:made-up-entry",
  ];
  const leftBehind = () => DRAFTS.filter((k) => store.has(k));

  beforeEach(() => {
    store.set(OWNER_KEY, "user-a");
    store.set("mindfulverse.theme.v1", "dark");
    for (const key of DRAFTS) {
      store.set(key, "private words");
    }
  });

  it('"fresh" removes them all and keeps settings', async () => {
    await resolveOwnerMismatch("fresh");
    expect(leftBehind()).toStrictEqual([]);
    expect(store.get("mindfulverse.theme.v1")).toBe("dark");
  });

  it('"merge" keeps them', async () => {
    await resolveOwnerMismatch("merge");
    expect(leftBehind()).toStrictEqual(DRAFTS);
  });
});

describe("a damaged progress row in the account", () => {
  const good = {
    khatm: null,
    last_read: { at: 5, ayah: 3, surah: 2 },
    session_progress: { s: { completedAt: 9, step: 2 } },
    surah_tadabbur: { "2": { ayah: 7, updatedAt: 4 } },
    visits: ["2026-12-01"],
  };

  it("syncs, and keeps the good items beside the bad ones", async () => {
    remoteProgress = {
      khatm: { createdAt: 1, id: "1", juz: {}, startDay: "2026-13-40" },
      last_read: good.last_read,
      session_progress: { ...good.session_progress, x: null },
      surah_tadabbur: { ...good.surah_tadabbur, "3": "x" },
      visits: ["2026-12-01", null, 4],
    };
    await syncNow();
    expect(getSyncStatus()).toBe("synced");
    expect(writtenProgress).toStrictEqual(good);
  });

  it.each([[{}], [[]], [3], ["x"], [true], [null]])(
    "syncs when every column is %j",
    async (junk) => {
      recordLastRead(2, 3);
      remoteProgress = {
        khatm: junk,
        last_read: junk,
        session_progress: junk,
        surah_tadabbur: junk,
        visits: junk,
      };
      await syncNow();
      expect(getSyncStatus()).toBe("synced");
      expect(getLocalProgress().lastRead).toMatchObject({ ayah: 3, surah: 2 });
    }
  );

  it("is not emptied by damaged progress on this device", async () => {
    remoteProgress = good;
    for (const key of ["visits", "sessionProgress", "surahTadabbur"]) {
      store.set(`mindfulverse.${key}.v1`, "{cut");
    }
    store.set("mindfulverse.lastRead.v1", "{}");
    await syncNow();
    expect(getSyncStatus()).toBe("synced");
    // The row is already right, so it is left as it was.
    expect(progressWrites).toBe(0);
    expect(getLocalProgress()).toStrictEqual({
      khatm: null,
      lastRead: good.last_read,
      sessionProgress: good.session_progress,
      surahTadabbur: good.surah_tadabbur,
      visits: good.visits,
    });
  });
});

describe("the progress write", () => {
  // As jsonb hands it back: keys in another order than the app writes them.
  const saved = () => ({
    khatm: null,
    last_read: { at: 5, ayah: 3, surah: 2 },
    session_progress: { b: { step: 2, completedAt: 9 }, a: { step: 1 } },
    surah_tadabbur: { "9": { updatedAt: 4, ayah: 7 } },
    visits: ["2026-12-01", "2026-12-02"],
  });

  it("is skipped when nothing changed, whatever the key order", async () => {
    remoteProgress = saved();
    await syncNow();
    await syncNow();
    expect(getSyncStatus()).toBe("synced");
    expect(progressWrites).toBe(0);
  });

  it("happens once for a change made here", async () => {
    remoteProgress = saved();
    recordLastRead(3, 4);
    await syncNow();
    expect(progressWrites).toBe(1);
    expect(writtenProgress).toMatchObject({ last_read: { ayah: 4, surah: 3 } });
    remoteProgress = writtenProgress as Record<string, unknown>;
    await syncNow();
    expect(progressWrites).toBe(1);
  });

  it("is skipped for a khatm plan that is already saved", async () => {
    startKhatm("2026-12-01");
    await syncNow();
    remoteProgress = structuredClone({
      ...saved(),
      khatm: getLocalProgress().khatm,
    }) as Record<string, unknown>;
    await syncNow();
    progressWrites = 0;
    await syncNow();
    expect(progressWrites).toBe(0);
  });

  it("happens when the row held junk that was parsed away", async () => {
    remoteProgress = { ...saved(), visits: [...saved().visits, null] };
    await syncNow();
    expect(progressWrites).toBe(1);
    expect(writtenProgress).toStrictEqual(saved());
  });

  it("happens when the row is missing, even with nothing to save", async () => {
    await syncNow();
    expect(progressWrites).toBe(1);
  });
});

describe("what the previous person left behind", () => {
  const PERSONAL = [
    "mindfulverse.circles.v2",
    "mindfulverse.circle.v1",
    "mindfulverse.circleSurah.v1",
    "mindfulverse.circlesClosed.v1",
    "mindfulverse.circleReflection.v1",
    "mindfulverse.followups.v1",
    "mindfulverse.feelingCloud.v1",
    "mindfulverse.feelingCloudId.v1",
  ];
  const SETTINGS = [
    "mindfulverse.theme.v1",
    "mindfulverse.readScale.v1",
    "mindfulverse.reciter.v1",
    "mindfulverse.installId.v1",
  ];
  const circle = (code: string) => ({
    code,
    name: "Made-up friends",
    plan: null,
    startDay: null,
    surah: 2,
    updatedAt: 1,
    verse: null,
    verseEnd: null,
  });
  const kept = (keys: string[]) => keys.filter((k) => store.has(k));
  let memberCalls: string[] = [];
  let restore = () => {};

  beforeEach(() => {
    memberCalls = [];
    restore = setCircleMemberCall(async (fn, args) => {
      memberCalls.push(`${fn} ${args.p_code}`);
      return null;
    });
    for (const key of [...PERSONAL, ...SETTINGS]) {
      store.set(key, "x");
    }
    store.set(
      "mindfulverse.circles.v2",
      JSON.stringify([circle("abc234"), circle("def567")])
    );
    store.set(
      "mindfulverse.circleTouched.v1",
      JSON.stringify({ abc234: "2026-12-01", def567: "2026-12-01" })
    );
    store.set(OWNER_KEY, "user-a");
  });
  afterEach(() => restore());

  it('"fresh" clears it, leaves the circles and tells open screens', async () => {
    const seen: (string | null)[] = [];
    const off = onJoinedCircleChange((c) => seen.push(c?.code ?? null));
    await resolveOwnerMismatch("fresh");
    off();
    expect(kept(PERSONAL)).toStrictEqual([]);
    expect(store.get("mindfulverse.circleTouched.v1")).toBe("{}");
    expect(kept(SETTINGS)).toStrictEqual(SETTINGS);
    expect(memberCalls).toStrictEqual([
      "circle_leave abc234",
      "circle_leave def567",
    ]);
    expect(seen.at(-1)).toBeNull();
  });

  it("does not count the device again when a refresh ends after leaving", async () => {
    const refreshed = refreshJoinedCircles(async (code) => {
      await resolveOwnerMismatch("fresh");
      return { ok: true, value: circle(code) };
    });
    await expect(refreshed).resolves.toStrictEqual([]);
    expect(
      memberCalls.filter((c) => c.startsWith("circle_touch"))
    ).toStrictEqual([]);
  });

  it('"merge" keeps all of it', async () => {
    await resolveOwnerMismatch("merge");
    expect(kept(PERSONAL)).toStrictEqual(PERSONAL);
    expect(memberCalls).toStrictEqual([]);
  });
});

describe("a damaged owner stamp", () => {
  it("asks whose data this is instead of syncing it", async () => {
    store.set(OWNER_KEY, "{}");
    addEntry({ body: "private", prompt: "p" });
    await syncNow();
    expect(getSyncStatus()).toBe("switched-account");
    expect(inserted).toStrictEqual([]);
  });
});

describe("switching accounts while a pass is running", () => {
  const theirs: Row = {
    body: "already in A",
    context_kind: null,
    context_ref: null,
    created_at: 1,
    deleted_at: null,
    id: "a-1",
    prompt: "",
  };
  const switchToB = () => {
    duringPull = null;
    currentUserId = "user-b";
    remoteJournal = [];
    void syncNow();
  };

  it("never uploads one person's writing or progress to the other", async () => {
    store.set(OWNER_KEY, "user-a");
    currentUserId = "user-a";
    addEntry({ body: "A's unsynced words", prompt: "" });
    duringPull = switchToB;
    await syncNow();
    expect(inserted).toStrictEqual([]);
    expect(progressWrites).toBe(0);
    expect(getSyncOwner()).toBe("user-a");
    expect(getSyncStatus()).toBe("switched-account");
    expect(getEntries()).toHaveLength(1);
  });

  it("holds on a first sync too, before the device had an owner", async () => {
    currentUserId = "user-a";
    remoteJournal = [theirs];
    duringPull = switchToB;
    await syncNow();
    expect(inserted).toStrictEqual([]);
    expect(progressWrites).toBe(0);
    expect(getSyncOwner()).toBe("user-a");
    expect(getSyncStatus()).toBe("switched-account");
  });

  it('brings nothing back after "Start fresh"', async () => {
    store.set(OWNER_KEY, "user-a");
    currentUserId = "user-a";
    remoteJournal = [theirs];
    let fresh: Promise<boolean> | undefined;
    // The new owner is stamped while the old pass still waits for its rows.
    duringPull = () => {
      switchToB();
      store.set(OWNER_KEY, "user-b");
      fresh = resolveOwnerMismatch("fresh");
    };
    await syncNow();
    await fresh;
    expect(inserted).toStrictEqual([]);
    expect(getEntries()).toStrictEqual([]);
    expect(getSyncOwner()).toBe("user-b");
  });

  it("saves and uploads nothing when the owner can't be saved", async () => {
    currentUserId = "user-a";
    remoteJournal = [theirs];
    addEntry({ body: "mine", prompt: "" });
    const save = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation((k: string, v: string) => {
        if (k === OWNER_KEY) {
          throw new Error("full");
        }
        store.set(k, v);
      });
    await syncNow();
    save.mockRestore();
    expect(getSyncStatus()).toBe("error");
    expect(inserted).toStrictEqual([]);
    expect(getEntries().map((e) => e.body)).toStrictEqual(["mine"]);
  });
});
