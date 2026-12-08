// Drafts persist per surah on every change, so nothing typed is ever lost
// (reload, app kill, leaving the screen). On native localStorage is the MMKV
// shim. Stored as { [verseKey]: ReflectionDraft }, empty drafts dropped. Old
// drafts ({ lessons, stirs, action }) are read through migrateDraft.
import {
  parseDraftObject,
  replaceDraft,
  TADABBUR_DRAFTS_PREFIX,
} from "./drafts";
import { hasReflection, migrateDraft } from "./reflectionPrompts";
import type { ReflectionDraft } from "./reflectionPrompts";

export function tadabburDraftKey(surah: number): string {
  return `${TADABBUR_DRAFTS_PREFIX}${surah}`;
}

/** A surah's stored drafts, keeping only those with something in them. */
export function parseTadabburDrafts(
  raw: string | null | undefined
): Record<string, ReflectionDraft> {
  const out: Record<string, ReflectionDraft> = {};
  for (const [verseKey, v] of Object.entries(parseDraftObject(raw) ?? {})) {
    const d = migrateDraft(v);
    if (hasReflection(d)) {
      out[verseKey] = d;
    }
  }
  return out;
}

/** Every kept draft for a surah. Never throws. */
export function loadTadabburDrafts(
  surah: number
): Record<string, ReflectionDraft> {
  try {
    return parseTadabburDrafts(localStorage.getItem(tadabburDraftKey(surah)));
  } catch {
    return {};
  }
}

/** Set (or, when empty, clear) one verse's draft. Never throws. */
export function saveTadabburDraft(
  surah: number,
  verseKey: string,
  draft: ReflectionDraft
): void {
  try {
    const all = loadTadabburDrafts(surah);
    if (hasReflection(draft)) {
      all[verseKey] = { ...draft, feelings: [...draft.feelings] };
    } else {
      // oxlint-disable-next-line typescript/no-dynamic-delete -- removing one verse draft by key
      delete all[verseKey];
    }
    const isEmpty = Object.keys(all).length === 0;
    replaceDraft(tadabburDraftKey(surah), isEmpty ? null : all);
  } catch {
    /* storage full or blocked: the draft stays in memory */
  }
}
