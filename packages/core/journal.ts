import { randomId } from "./installId";
import { markJournalDirty } from "./syncFlags";
// The journal's local store (localStorage). sync/engine.ts backs it up when
// signed in.
import type { JournalEntry, JournalTombstone } from "./types";

const KEY = "mindfulverse.journal.v1";
const TOMBSTONES_KEY = "mindfulverse.journal.deleted.v1";
/** Journal text that couldn't be read, kept as it was (then ".2", ".3"…). */
export const UNREADABLE_KEY = "mindfulverse.journal.unreadable.v1";

/** Fired on window after the user saves an entry (not on sync writes).
 *  Only where window is an EventTarget: on React Native `window` aliases the
 *  global but has no dispatchEvent, and saving must not throw there. */
export const JOURNAL_SAVED_EVENT = "mindfulverse:journal-saved";

function notifySaved(): void {
  const g = globalThis as {
    window?: { dispatchEvent?: (e: unknown) => boolean };
    Event?: new (type: string) => unknown;
  };
  if (
    typeof g.window?.dispatchEvent === "function" &&
    typeof g.Event === "function"
  ) {
    g.window.dispatchEvent(new g.Event(JOURNAL_SAVED_EVENT));
  }
}

export type EntryAddedListener = (entry: JournalEntry) => void;
const entryAddedListeners = new Set<EntryAddedListener>();

/** Called after addEntry saves locally (not on sync writes). A listener that
 *  throws never fails the save. Returns an unsubscribe. */
export function onEntryAdded(listener: EntryAddedListener): () => void {
  entryAddedListeners.add(listener);
  return () => {
    entryAddedListeners.delete(listener);
  };
}

function notifyEntryAdded(entry: JournalEntry): void {
  for (const listener of entryAddedListeners) {
    try {
      listener(entry);
    } catch {
      // A side effect (e.g. the circle count) must never undo a kept entry.
    }
  }
}

function isEntry(value: unknown): value is JournalEntry {
  const e = value as Partial<JournalEntry> | null;
  return (
    typeof e === "object" &&
    e !== null &&
    typeof e.id === "string" &&
    typeof e.createdAt === "number" &&
    typeof e.prompt === "string" &&
    typeof e.body === "string"
  );
}

function hasGoodContext({ context }: JournalEntry): boolean {
  const c = context as { kind?: unknown; ref?: unknown } | null | undefined;
  return (
    (c ?? null) === null ||
    (typeof c?.kind === "string" &&
      (typeof c.ref === "string" || (c.ref ?? null) === null))
  );
}

/** The entries in stored text, and whether all of the text was readable. An
 *  entry with a damaged context keeps its words and loses the context. */
export function parseEntries(raw: string | null | undefined): {
  entries: JournalEntry[];
  intact: boolean;
} {
  if (!raw) {
    return { entries: [], intact: true };
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (Array.isArray(value)) {
      const readable = value.filter(isEntry);
      const intact =
        readable.length === value.length && readable.every(hasGoodContext);
      const entries = readable.map((e) => {
        if (hasGoodContext(e)) {
          return e;
        }
        const { context: _, ...words } = e;
        return words;
      });
      return { entries, intact };
    }
  } catch {
    // Not JSON: cut off or damaged.
  }
  return { entries: [], intact: false };
}

function readAll(): JournalEntry[] {
  try {
    return parseEntries(localStorage.getItem(KEY)).entries;
  } catch {
    return [];
  }
}

const unreadableKey = (n: number, base: string = UNREADABLE_KEY): string =>
  n === 1 ? base : `${base}.${n}`;

/** Keep a copy of damaged text (the journal's, unless `base` says otherwise)
 *  in the next free place. Throws when it can't be stored. */
export function setAside(raw: string, base?: string): void {
  let n = 1;
  for (;;) {
    const kept = localStorage.getItem(unreadableKey(n, base));
    if (kept === raw) {
      return;
    }
    if (kept === null) {
      localStorage.setItem(unreadableKey(n, base), raw);
      return;
    }
    n += 1;
  }
}

/** Set journal text aside if any of it can't be read. Call before replacing
 *  it: this throws when the copy can't be stored, so nothing is lost. */
export function keepIfUnreadable(raw: string | null | undefined): void {
  if (raw && !parseEntries(raw).intact) {
    setAside(raw);
  }
}

function writeAll(entries: JournalEntry[]): void {
  keepIfUnreadable(localStorage.getItem(KEY));
  localStorage.setItem(KEY, JSON.stringify(entries));
}

export function getEntries(): JournalEntry[] {
  return readAll().sort((a, b) => b.createdAt - a.createdAt);
}

function isTombstone(value: unknown): value is JournalTombstone {
  const t = value as Partial<JournalTombstone> | null;
  return typeof t?.id === "string" && typeof t.deletedAt === "number";
}

export function getTombstones(): JournalTombstone[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(TOMBSTONES_KEY) ?? "[]"
    );
    return Array.isArray(value) ? value.filter(isTombstone) : [];
  } catch {
    return [];
  }
}

/** Sync engine writes merged state back; never marks dirty. */
export function replaceAll(
  entries: JournalEntry[],
  tombstones: JournalTombstone[]
): void {
  writeAll(entries);
  localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(tombstones));
}

/** Wipe the journal from this device (account-switch "start fresh"),
 *  including any damaged copies that were set aside. */
export function clearJournal(): void {
  localStorage.removeItem(KEY);
  localStorage.removeItem(TOMBSTONES_KEY);
  for (let n = 1; localStorage.getItem(unreadableKey(n)) !== null; n += 1) {
    localStorage.removeItem(unreadableKey(n));
  }
}

export function addEntry(
  input: Omit<JournalEntry, "id" | "createdAt">
): JournalEntry {
  const entry: JournalEntry = {
    ...input,
    createdAt: Date.now(),
    id: randomId(),
  };
  const all = readAll();
  all.push(entry);
  writeAll(all);
  markJournalDirty();
  notifySaved();
  notifyEntryAdded(entry);
  return entry;
}

/** True once today's (local date) daily check-in reflection is saved. */
export function checkedInToday(now = new Date()): boolean {
  const today = now.toDateString();
  return readAll().some(
    (e) =>
      e.context?.kind === "checkin" &&
      new Date(e.createdAt).toDateString() === today
  );
}

export function deleteEntry(id: string): void {
  // Tombstone first: if this write fails the entry stays, rather than being
  // removed with no marker and restored by the next sync.
  const tombs = getTombstones();
  if (!tombs.some((t) => t.id === id)) {
    tombs.push({ deletedAt: Date.now(), id });
    localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(tombs));
  }
  writeAll(readAll().filter((e) => e.id !== id));
  markJournalDirty();
}
