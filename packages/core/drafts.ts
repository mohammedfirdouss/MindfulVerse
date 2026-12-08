import { setAside } from "./journal";

// Unsaved writing kept on this device: the check-in, each surah's tadabbur and
// each session.
export const CHECKIN_DRAFT_KEY = "mindfulverse.checkinDraft.v1";
export const TADABBUR_DRAFTS_PREFIX = "mindfulverse.tadabburDrafts.v1:";
export const SESSION_DRAFT_PREFIX = "mindfulverse.sessionDraft.v1:";

/** Remove every draft, so the next person on this device can't read them. */
export function clearDrafts(): void {
  const keys = Array.from({ length: localStorage.length }, (_, i) =>
    localStorage.key(i)
  );
  for (const key of keys) {
    if (
      key === CHECKIN_DRAFT_KEY ||
      key?.startsWith(TADABBUR_DRAFTS_PREFIX) ||
      key?.startsWith(SESSION_DRAFT_PREFIX)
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

export function readCheckinDraft(): string {
  try {
    return localStorage.getItem(CHECKIN_DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeCheckinDraft(text: string): void {
  try {
    if (text) {
      localStorage.setItem(CHECKIN_DRAFT_KEY, text);
    } else {
      localStorage.removeItem(CHECKIN_DRAFT_KEY);
    }
  } catch {
    // Storage full or blocked: the draft is a convenience.
  }
}
