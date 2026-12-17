import { forgetCircles } from "../circles";
import { isDuplicateKeyError } from "../dbErrors";
import { clearDrafts, remapFollowUpDrafts } from "../drafts";
import { forgetCloudChoice } from "../feelingCloud";
import {
  clearFollowUpState,
  loadFollowUpState,
  remapFollowUpIds,
  saveFollowUpState,
} from "../followUps";
import { randomId } from "../installId";
import {
  clearJournal,
  getEntries,
  getTombstones,
  replaceAll,
} from "../journal";
import { parseKhatm } from "../khatm";
import {
  getLocalProgress,
  replaceLocalProgress,
  clearLocalProgress,
  parseLastRead,
  parseSessionProgress,
  parseSurahTadabbur,
  parseVisits,
} from "../progress";
import { isDirty, clearDirty, dirtyGeneration, onDirty } from "../syncFlags";
import type { LocalProgress } from "../types";
// Local-first sync: pull remote → merge (commutative, from merge.ts) → write
// merged state locally → push the diff. Runs on sign-in, foreground, reconnect
// (via the host's SyncTriggers), and debounced after local writes. Failures set status and retry on the next
// trigger — they never surface as exceptions to callers.
import { backend } from "./backend";
import {
  adoptEntries,
  mergeJournal,
  mergeProgress,
  entryToRow,
  pruneTombstones,
} from "./merge";
import type { RemoteJournalRow } from "./merge";

/**
 * What starts a sync pass, per platform. Web wires these to navigator.onLine,
 * the window "online" event and document visibilitychange; native to NetInfo
 * and AppState. The host installs one with configureSyncTriggers() before
 * calling initSync() or syncNow().
 */
export interface SyncTriggers {
  /** Best current guess at connectivity; false skips a pass as "offline". */
  isOnline(): boolean;
  /** Call cb whenever connectivity returns. Returns an unsubscribe. */
  onOnline(cb: () => void): () => void;
  /** Call cb whenever the app returns to the foreground. Returns an unsubscribe. */
  onForeground(cb: () => void): () => void;
}

let triggers: SyncTriggers | null = null;

export function configureSyncTriggers(t: SyncTriggers): void {
  triggers = t;
}

function getTriggers(): SyncTriggers {
  if (!triggers) {
    throw new Error("configureSyncTriggers() must run before sync");
  }
  return triggers;
}

export type SyncStatus =
  | "idle"
  | "syncing"
  | "synced"
  | "offline"
  | "error"
  | "signed-out"
  | "switched-account";

// Account ownership of the local store.
// localStorage carries no identity of its own. Without a marker, signing out
// as A and in as B would push A's journal into B's account (and pull B's onto
// A's device). We stamp the owning user id before a pass saves anything here and
// refuse to sync when it disagrees, until the user picks a resolution.
const OWNER_KEY = "mindfulverse.sync.owner.v1";

export function getSyncOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}
function setSyncOwner(userId: string): void {
  try {
    localStorage.setItem(OWNER_KEY, userId);
  } catch {
    /* storage full/blocked */
  }
}

// Set when local entries must be re-keyed for this account before the next
// push: after a "merge" account switch, or after a push found an id that
// belongs to another account. Kept in storage so a failed pass retries it.
const ADOPT_KEY = "mindfulverse.sync.adopt.v1";

function adoptPendingFor(userId: string): boolean {
  try {
    return localStorage.getItem(ADOPT_KEY) === userId;
  } catch {
    return false;
  }
}
function requestAdopt(userId: string): void {
  try {
    localStorage.setItem(ADOPT_KEY, userId);
  } catch {
    /* storage full/blocked */
  }
}
function clearAdopt(): void {
  try {
    localStorage.removeItem(ADOPT_KEY);
  } catch {
    /* storage blocked */
  }
}

/** True when this device already holds a *different* account's data. */
export function ownerMismatch(stored: string | null, current: string): boolean {
  return stored !== null && stored !== current;
}

let status: SyncStatus = "idle";
const listeners = new Set<(s: SyncStatus) => void>();
function setStatus(s: SyncStatus): void {
  status = s;
  for (const cb of listeners) {
    cb(s);
  }
}
export function getSyncStatus(): SyncStatus {
  return status;
}
export function onSyncStatus(cb: (s: SyncStatus) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Shared wording for sync status, used on both the Account and Journal pages. */
export function statusLabel(s: SyncStatus): string {
  switch (s) {
    case "synced": {
      return "Backed up ✓";
    }
    case "syncing": {
      return "Backing up…";
    }
    case "offline": {
      return "Offline. Will sync when you're back.";
    }
    case "error": {
      return "Backup hit a snag. Will retry.";
    }
    case "switched-account": {
      return "This device holds another account's journal. Open Account to resolve.";
    }
    default: {
      return "";
    }
  }
}

/** Statuses where the journal isn't safely backed up, so the line about it
 *  belongs at the top of the page. */
export function backupNeedsAttention(s: SyncStatus): boolean {
  return s === "offline" || s === "error" || s === "switched-account";
}

export function makeDebounced(fn: () => void, ms: number): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  return () => {
    clearTimeout(t);
    t = setTimeout(fn, ms);
  };
}

let inFlight = false;
// Set when syncNow() is called while a pass is running: that call may carry a
// write the running pass has already read past, so one more pass follows.
let rerunRequested = false;
// Set when a pass finds nobody signed in. Passive triggers (focus, reconnect,
// the debounced dirty sync) skip while it's set so a signed-out user doesn't
// hammer /auth on every tab focus or scroll pause; an explicit syncNow()
// always clears it and runs.
let knownSignedOut = false;

const PULL_PAGE_SIZE = 1000;
const PUSH_BATCH_SIZE = 100;

export async function syncNow(): Promise<void> {
  // Cleared before the auth check: an explicit call (sign-in, "Sync now") is
  // always allowed to re-test whether somebody is signed in.
  knownSignedOut = false;
  if (inFlight) {
    rerunRequested = true;
    return;
  }
  inFlight = true;
  try {
    // A loop rather than a check after the pass: the pass ends through early
    // returns (push failed, signed out, ...) that must not skip the rerun.
    do {
      rerunRequested = false;
      await runPass();
    } while (rerunRequested);
  } finally {
    inFlight = false;
  }
}

/** JSON with object keys in order, since jsonb returns them in its own. */
function sortedJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1))
        )
      : item
  );
}

/** One sync pass. Only syncNow() calls this, with inFlight already set. */
async function runPass(): Promise<void> {
  const startGeneration = dirtyGeneration();
  try {
    if (!getTriggers().isOnline()) {
      setStatus("offline");
      return;
    }
    const userId = (await backend.currentUser())?.id;
    if (!userId) {
      knownSignedOut = true;
      setStatus("signed-out");
      return;
    }

    // Another account's data is sitting in localStorage: touch nothing until
    // the user resolves it on /account (resolveOwnerMismatch).
    if (ownerMismatch(getSyncOwner(), userId)) {
      setStatus("switched-account");
      return;
    }
    const db = await backend.database();

    setStatus("syncing");

    // --- journal ---
    // Paginate to exhaustion: a fixed .limit() silently truncates a long
    // journal, and a truncated pull would look like "missing remotely" and
    // re-push rows forever.
    const remoteRows: RemoteJournalRow[] = [];
    for (let from = 0; ; from += PULL_PAGE_SIZE) {
      const { data: page, error: pullErr } = await db
        .from("journal_entries")
        .select(
          "id, prompt, body, context_kind, context_ref, created_at, deleted_at"
        )
        .eq("user_id", userId) // defense in depth; RLS already scopes this
        .order("created_at", { ascending: false })
        .order("id", { ascending: false }) // same order on every page
        .range(from, from + PULL_PAGE_SIZE - 1);
      if (pullErr) {
        setStatus("error");
        return;
      }
      const rows = (page ?? []) as RemoteJournalRow[];
      remoteRows.push(...rows);
      if (rows.length < PULL_PAGE_SIZE) {
        break;
      }
    }
    // The account can change during any request.
    if (ownerMismatch(getSyncOwner(), userId)) {
      setStatus("switched-account");
      return;
    }
    setSyncOwner(userId);
    if (getSyncOwner() !== userId) {
      // Not saved, so the next account couldn't tell whose data this is.
      setStatus("error");
      return;
    }
    let localEntries = getEntries();
    if (adoptPendingFor(userId)) {
      const adopted = adoptEntries(localEntries, remoteRows, randomId);
      localEntries = adopted.entries;
      replaceAll(localEntries, getTombstones());
      if (adopted.idMap.size > 0) {
        saveFollowUpState(remapFollowUpIds(loadFollowUpState(), adopted.idMap));
        remapFollowUpDrafts(adopted.idMap);
      }
      clearAdopt();
    }
    const merged = mergeJournal(localEntries, getTombstones(), remoteRows);
    replaceAll(merged.entries, merged.tombstones);
    const remoteIds = new Set(remoteRows.map((r) => r.id));

    let pushFailed = false;
    // Requests go out as whoever is signed in by then. Naming the owner makes
    // the database refuse the row if that is someone else.
    const toInsert = merged.toInsert.map((e) => ({
      ...entryToRow(e),
      user_id: userId,
    }));
    for (let i = 0; i < toInsert.length; i += PUSH_BATCH_SIZE) {
      const batch = toInsert.slice(i, i + PUSH_BATCH_SIZE);
      const { error } = await db.from("journal_entries").insert(batch);
      if (!error) {
        continue;
      }
      // One bad row must not sink the batch: retry row-by-row.
      for (const row of batch) {
        const { error: rowErr } = await db
          .from("journal_entries")
          .insert([row]);
        if (!rowErr) {
          continue;
        }
        // A primary-key collision. Only harmless when the id is in this account.
        const duplicate = isDuplicateKeyError(rowErr);
        if (duplicate && remoteIds.has(row.id)) {
          continue; // already in this account
        }
        pushFailed = true;
        if (duplicate) {
          // The id exists but not in this account, so it belongs to another
          // one and can never be inserted here. Re-key on the next pass.
          requestAdopt(userId);
        }
      }
    }
    for (const id of merged.toDelete) {
      const tomb = merged.tombstones.find((t) => t.id === id);
      const { error } = await db
        .from("journal_entries")
        .update({ deleted_at: tomb?.deletedAt ?? Date.now() })
        .eq("id", id);
      if (error) {
        pushFailed = true;
      }
    }

    // --- progress ---
    const { data: remoteProgress, error: progErr } = await db
      .from("progress")
      .select("visits, session_progress, surah_tadabbur, last_read, khatm")
      .eq("user_id", userId)
      .maybeSingle();
    if (progErr) {
      setStatus("error");
      return;
    }
    if (ownerMismatch(getSyncOwner(), userId)) {
      setStatus("switched-account");
      return;
    }
    const remoteLp: LocalProgress | null = remoteProgress
      ? {
          khatm: parseKhatm(remoteProgress.khatm),
          lastRead: parseLastRead(remoteProgress.last_read),
          sessionProgress: parseSessionProgress(
            remoteProgress.session_progress
          ),
          surahTadabbur: parseSurahTadabbur(remoteProgress.surah_tadabbur),
          visits: parseVisits(remoteProgress.visits),
        }
      : null;
    const mergedProgress = mergeProgress(getLocalProgress(), remoteLp);
    replaceLocalProgress(mergedProgress);
    const row = {
      khatm: mergedProgress.khatm,
      last_read: mergedProgress.lastRead,
      session_progress: mergedProgress.sessionProgress,
      surah_tadabbur: mergedProgress.surahTadabbur,
      visits: mergedProgress.visits,
    };
    // Compared with the raw row, so damaged items dropped above are rewritten.
    if (!remoteProgress || sortedJson(row) !== sortedJson(remoteProgress)) {
      const { error } = remoteProgress
        ? await db.from("progress").update(row).eq("user_id", userId)
        : await db.from("progress").insert([{ ...row, user_id: userId }]);
      if (error) {
        setStatus("error");
        return;
      }
    }

    if (pushFailed) {
      setStatus("error");
      return;
    }

    if (ownerMismatch(getSyncOwner(), userId)) {
      setStatus("switched-account");
      return;
    }

    // The pull above was exhaustive, so "absent remotely" is trustworthy:
    // retire tombstones older than the TTL whose deletion is confirmed.
    // Read fresh: a delete made while the push was awaiting must survive.
    const tombstones = getTombstones();
    const keptTombstones = pruneTombstones(tombstones, remoteRows, {
      fullPull: true,
      now: Date.now(),
    });
    if (keptTombstones.length !== tombstones.length) {
      replaceAll(getEntries(), keptTombstones);
    }

    clearDirty(startGeneration);
    setStatus("synced");
  } catch {
    setStatus(getTriggers().isOnline() ? "error" : "offline");
  }
}

/**
 * Resolve a "switched-account" standoff, then sync normally.
 * - "merge": adopt whatever is on this device into the account now signed in.
 *   Entries get new ids on the next pass (ids are global, so the old ones
 *   stay with the previous account).
 * - "fresh": wipe what the previous person left here first (journal, drafts,
 *   progress, circles, follow-ups, feelings choice), so the new
 *   account starts from its own server state only. Device settings stay.
 * False when nothing changed because the server was out of reach.
 */
export async function resolveOwnerMismatch(
  choice: "merge" | "fresh"
): Promise<boolean> {
  let userId: string | undefined;
  try {
    userId = (await backend.currentUser())?.id;
  } catch {
    // Out of reach: change nothing, so the person can choose again.
    return false;
  }
  if (!userId) {
    knownSignedOut = true;
    setStatus("signed-out");
    return false;
  }
  if (choice === "fresh") {
    clearJournal();
    clearDrafts();
    clearLocalProgress();
    clearFollowUpState();
    forgetCircles();
    forgetCloudChoice();
    clearAdopt();
  } else {
    requestAdopt(userId);
  }
  setSyncOwner(userId);
  clearDirty();
  await syncNow();
  return true;
}

const debouncedSync = makeDebounced(() => {
  if (!knownSignedOut) {
    void syncNow();
  }
}, 3000);

/** Earlier versions kept a log of what was opened and shared. Nothing reads it. */
function dropOldEventLog(): void {
  try {
    localStorage.removeItem("mindfulverse.events.v1");
    localStorage.removeItem("mindfulverse.firstSeen.v1");
  } catch {
    /* storage blocked */
  }
}

export function initSync(): void {
  dropOldEventLog();
  const t = getTriggers();
  onDirty(debouncedSync);
  t.onOnline(() => {
    if (!knownSignedOut) {
      void syncNow();
    }
  });
  t.onForeground(() => {
    if (!knownSignedOut) {
      void syncNow();
    }
  });
  if (isDirty()) {
    debouncedSync();
  }
  void syncNow(); // covers the sign-in-then-reload case
}
