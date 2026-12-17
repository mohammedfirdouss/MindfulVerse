import { setAside } from "./journal";
import type { SurahReflectionDraft } from "./surahReflection";

// Unsaved writing kept on this device: the check-in, each surah's tadabbur and
// intention, each surah's closing reflection, and each session.
export const CHECKIN_DRAFT_KEY = "mindfulverse.checkinDraft.v1";
export const TADABBUR_DRAFTS_PREFIX = "mindfulverse.tadabburDrafts.v1:";
export const SESSION_DRAFT_PREFIX = "mindfulverse.sessionDraft.v1:";
export const INTENTION_DRAFT_PREFIX = "mindfulverse.intentionDraft.v1:";
export const SURAH_REFLECTION_DRAFT_PREFIX =
  "mindfulverse.surahReflectionDraft.v1:";

/** Remove every draft, so the next person on this device can't read them. */
export function clearDrafts(): void {
  const keys = Array.from({ length: localStorage.length }, (_, i) =>
    localStorage.key(i)
  );
  for (const key of keys) {
    if (
      key === CHECKIN_DRAFT_KEY ||
      key?.startsWith(TADABBUR_DRAFTS_PREFIX) ||
      key?.startsWith(SESSION_DRAFT_PREFIX) ||
      key?.startsWith(INTENTION_DRAFT_PREFIX) ||
      key?.startsWith(SURAH_REFLECTION_DRAFT_PREFIX)
    ) {
      localStorage.removeItem(key);
    }
  }
}

/** A stored draft's JSON object, or null when the text isn't one. */
export function parseDraftObject(
  raw: string | null | undefined
): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Replace a stored draft, or remove it when `draft` is null. Text there that
 *  can't be read is kept beside it first. Throws when storage does. */
export function replaceDraft(key: string, draft: object | null): void {
  const old = localStorage.getItem(key);
  if (old && !parseDraftObject(old)) {
    setAside(old, `${key}.unreadable`);
  }
  if (draft) {
    localStorage.setItem(key, JSON.stringify(draft));
  } else {
    localStorage.removeItem(key);
  }
}

function readText(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeText(key: string, text: string): void {
  try {
    if (text) {
      localStorage.setItem(key, text);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Storage full or blocked: the draft is a convenience.
  }
}

export function readCheckinDraft(): string {
  return readText(CHECKIN_DRAFT_KEY);
}

export function writeCheckinDraft(text: string): void {
  writeText(CHECKIN_DRAFT_KEY, text);
}

/** A surah's typed intention, until Begin or Continue keeps it. */
export function readIntentionDraft(surah: number): string {
  return readText(INTENTION_DRAFT_PREFIX + surah);
}

export function writeIntentionDraft(surah: number, text: string): void {
  writeText(INTENTION_DRAFT_PREFIX + surah, text);
}

/** A surah's closing reflection, until it is kept in the journal. */
export function readSurahReflectionDraft(surah: number): SurahReflectionDraft {
  const saved = parseDraftObject(
    readText(SURAH_REFLECTION_DRAFT_PREFIX + surah) || null
  );
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    more: text(saved?.more),
    passage: text(saved?.passage),
    why: text(saved?.why),
  };
}

export function writeSurahReflectionDraft(
  surah: number,
  draft: SurahReflectionDraft
): void {
  const empty = !(draft.more || draft.passage || draft.why);
  writeText(
    SURAH_REFLECTION_DRAFT_PREFIX + surah,
    empty ? "" : JSON.stringify(draft)
  );
}
