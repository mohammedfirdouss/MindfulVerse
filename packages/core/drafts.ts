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
