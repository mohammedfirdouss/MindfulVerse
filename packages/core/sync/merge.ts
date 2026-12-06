// Pure merge logic for local-first sync. Every merge is commutative and
// idempotent: journal = union by id with soft-delete tombstones winning;
// progress = per-key max / earliest-completion / latest-read / set-union.
import { mergeKhatm } from "../khatm";
import type { JournalEntry, JournalTombstone, LocalProgress } from "../types";

export interface RemoteJournalRow {
  id: string;
  prompt: string;
  body: string;
  context_kind: string | null;
  context_ref: string | null;
  created_at: number;
  deleted_at: number | null;
}
export interface JournalMergeResult {
  entries: JournalEntry[];
  tombstones: JournalTombstone[];
  toInsert: JournalEntry[];
  toDelete: string[];
}

export function rowToEntry(row: RemoteJournalRow): JournalEntry {
  const entry: JournalEntry = {
    body: row.body,
    createdAt: row.created_at,
    id: row.id,
    prompt: row.prompt,
  };
  if (row.context_kind) {
    entry.context = {
      kind: row.context_kind as NonNullable<JournalEntry["context"]>["kind"],
      ...(row.context_ref ? { ref: row.context_ref } : {}),
    };
  }
  return entry;
}

export function entryToRow(
  e: JournalEntry
): Omit<RemoteJournalRow, "deleted_at"> {
  return {
    body: e.body,
    context_kind: e.context?.kind ?? null,
    context_ref: e.context?.ref ?? null,
    created_at: e.createdAt,
    id: e.id,
    prompt: e.prompt,
  };
}

export function mergeJournal(
  local: JournalEntry[],
  tombstones: JournalTombstone[],
  remote: RemoteJournalRow[]
): JournalMergeResult {
  const dead = new Map(tombstones.map((t) => [t.id, t.deletedAt]));
  for (const row of remote) {
    if (
      row.deleted_at !== null &&
      row.deleted_at !== undefined &&
      !dead.has(row.id)
    ) {
      dead.set(row.id, row.deleted_at);
    }
  }
  const merged = new Map<string, JournalEntry>();
  for (const e of local) {
    if (!dead.has(e.id)) {
      merged.set(e.id, e);
    }
  }
  const remoteIds = new Set<string>();
  for (const row of remote) {
    remoteIds.add(row.id);
    if (!dead.has(row.id) && !merged.has(row.id)) {
      merged.set(row.id, rowToEntry(row));
    }
  }
  const remoteDeleted = new Set(
    remote
      .filter((r) => r.deleted_at !== null && r.deleted_at !== undefined)
      .map((r) => r.id)
  );
  return {
    entries: [...merged.values()].sort((a, b) => b.createdAt - a.createdAt),
    toDelete: [...dead.keys()].filter(
      (id) => remoteIds.has(id) && !remoteDeleted.has(id)
    ),
    toInsert: local.filter((e) => !dead.has(e.id) && !remoteIds.has(e.id)),
    tombstones: [...dead].map(([id, deletedAt]) => ({ deletedAt, id })),
  };
}

export interface AdoptResult {
  entries: JournalEntry[];
  /** Old id to new id, for every entry whose id changed. */
  idMap: Map<string, string>;
}

const contentKey = (createdAt: number, prompt: string, body: string): string =>
  JSON.stringify([createdAt, prompt, body]);

/**
 * Re-key local entries so they can be pushed into the account now signed in.
 * Entry ids are a global primary key, so an entry first synced under another
 * account can never be inserted again under its old id. An entry the account
 * already holds keeps its id; one with the same time, prompt and body as an
 * account row takes that row's id (no duplicate after switching back and
 * forth); every other entry gets a fresh id. Follow-up answers point at an
 * entry id through context.ref and are remapped to match.
 */
export function adoptEntries(
  local: JournalEntry[],
  remote: RemoteJournalRow[],
  newId: () => string
): AdoptResult {
  const remoteIds = new Set(remote.map((r) => r.id));
  const byContent = new Map<string, string>();
  for (const row of remote) {
    const key = contentKey(row.created_at, row.prompt, row.body);
    if (!byContent.has(key)) {
      byContent.set(key, row.id);
    }
  }
  const idMap = new Map<string, string>();
  for (const e of local) {
    if (!remoteIds.has(e.id)) {
      const twin = byContent.get(contentKey(e.createdAt, e.prompt, e.body));
      idMap.set(e.id, twin ?? newId());
    }
  }
  const seen = new Set<string>();
  const entries: JournalEntry[] = [];
  for (const e of local) {
    const id = idMap.get(e.id) ?? e.id;
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    const ref =
      e.context?.kind === "followup" && e.context.ref
        ? idMap.get(e.context.ref)
        : undefined;
    entries.push({
      ...e,
      id,
      ...(e.context && ref ? { context: { ...e.context, ref } } : {}),
    });
  }
  return { entries, idMap };
}

/** Tombstones are kept this long before they become eligible for pruning. */
export const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * Drop tombstones that have done their job. A tombstone is only dropped when
 * it is older than the TTL AND its deletion is confirmed remotely — either the
 * remote row carries a `deleted_at`, or (only meaningful after a FULL pull)
 * the row is gone from the server entirely. Anything unconfirmed is kept, so a
 * partial/failed pull can never resurrect a deleted entry.
 */
export function pruneTombstones(
  tombstones: JournalTombstone[],
  remote: RemoteJournalRow[],
  opts: { now: number; fullPull: boolean }
): JournalTombstone[] {
  const remoteIds = new Set(remote.map((r) => r.id));
  const remoteDeleted = new Set(
    remote
      .filter((r) => r.deleted_at !== null && r.deleted_at !== undefined)
      .map((r) => r.id)
  );
  return tombstones.filter((t) => {
    if (opts.now - t.deletedAt <= TOMBSTONE_TTL_MS) {
      return true;
    }
    const confirmed =
      remoteDeleted.has(t.id) || (opts.fullPull && !remoteIds.has(t.id));
    return !confirmed;
  });
}

type TadabburMark = LocalProgress["surahTadabbur"][string];
type LastRead = NonNullable<LocalProgress["lastRead"]>;

/** The further verse wins; on the same verse, the later write. */
function laterTadabbur(a: TadabburMark, b: TadabburMark): TadabburMark {
  if (a.ayah !== b.ayah) {
    return a.ayah > b.ayah ? a : b;
  }
  return a.updatedAt >= b.updatedAt ? a : b;
}

/** The later read wins; a tie goes to the larger surah, then the larger
 *  ayah, so the result is the same whichever side is local. */
function laterRead(a: LastRead, b: LastRead): LastRead {
  if (a.at !== b.at) {
    return a.at > b.at ? a : b;
  }
  if (a.surah !== b.surah) {
    return a.surah > b.surah ? a : b;
  }
  return a.ayah >= b.ayah ? a : b;
}

export function mergeProgress(
  local: LocalProgress,
  remote: LocalProgress | null
): LocalProgress {
  if (!remote) {
    return local;
  }
  const visits = [...new Set([...local.visits, ...remote.visits])]
    .sort()
    .slice(-366);
  const sessionProgress: LocalProgress["sessionProgress"] = {};
  for (const key of new Set([
    ...Object.keys(local.sessionProgress),
    ...Object.keys(remote.sessionProgress),
  ])) {
    const a = local.sessionProgress[key];
    const b = remote.sessionProgress[key];
    const completions = [a?.completedAt, b?.completedAt].filter(
      (x): x is number => x !== null && x !== undefined
    );
    sessionProgress[key] = {
      step: Math.max(a?.step ?? -1, b?.step ?? -1),
      ...(completions.length ? { completedAt: Math.min(...completions) } : {}),
    };
  }
  const surahTadabbur: LocalProgress["surahTadabbur"] = {};
  for (const key of new Set([
    ...Object.keys(local.surahTadabbur),
    ...Object.keys(remote.surahTadabbur),
  ])) {
    const a = local.surahTadabbur[key];
    const b = remote.surahTadabbur[key];
    surahTadabbur[key] = a && b ? laterTadabbur(a, b) : (a ?? b);
  }
  const lastRead =
    local.lastRead && remote.lastRead
      ? laterRead(local.lastRead, remote.lastRead)
      : (local.lastRead ?? remote.lastRead);
  return {
    khatm: mergeKhatm(local.khatm ?? null, remote.khatm ?? null),
    lastRead,
    sessionProgress,
    surahTadabbur,
    visits,
  };
}
