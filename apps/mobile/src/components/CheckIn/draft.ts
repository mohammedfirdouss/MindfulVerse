// An unsaved check-in reflection survives leaving the screen (or the OS
// killing the app). Same key as web; localStorage is the MMKV shim here.
import { CHECKIN_DRAFT_KEY } from "@mindfulverse/core/drafts";

export function readDraft(): string {
  try {
    return localStorage.getItem(CHECKIN_DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeDraft(v: string): void {
  try {
    if (v) {
      localStorage.setItem(CHECKIN_DRAFT_KEY, v);
    } else {
      localStorage.removeItem(CHECKIN_DRAFT_KEY);
    }
  } catch {
    /* storage full or blocked — the draft is a convenience */
  }
}
