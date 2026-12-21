// Dirty-state bridge between the storage modules (journal/progress) and the
// sync engine — its own module so journal.ts never imports sync/engine.ts (no cycle).
const DIRTY_KEY = "mindfulverse.sync.dirty.v1"; // "1" when a push is pending

let listener: (() => void) | null = null;
// Bumped on every mark, so a sync pass can tell whether a write landed after
// it started (and must not clear the flag for that write).
let generation = 0;

export function onDirty(cb: () => void): void {
  listener = cb;
}

function mark(): void {
  generation += 1;
  try {
    localStorage.setItem(DIRTY_KEY, "1");
  } catch {
    /* storage full — sync will full-diff anyway */
  }
  listener?.();
}
export function markJournalDirty(): void {
  mark();
}
export function markProgressDirty(): void {
  mark();
}
export function isDirty(): boolean {
  try {
    return localStorage.getItem(DIRTY_KEY) === "1";
  } catch {
    return false;
  }
}
/** Read before a pass starts and hand to clearDirty() when it finishes. */
export function dirtyGeneration(): number {
  return generation;
}
/**
 * Clear the pending-push flag. With `sinceGeneration`, only when nothing has
 * been marked dirty since that generation was read.
 */
export function clearDirty(sinceGeneration?: number): void {
  if (sinceGeneration !== undefined && sinceGeneration !== generation) {
    return;
  }
  try {
    localStorage.removeItem(DIRTY_KEY);
  } catch {
    /* ignore */
  }
}
