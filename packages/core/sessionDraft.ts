// An unsaved session reflection survives leaving the final screen (or the OS
// killing the app), the way the check-in and tadabbur drafts already do.
import { parseDraftObject, replaceDraft, SESSION_DRAFT_PREFIX } from "./drafts";

export interface SessionDraft {
  body: string;
  action: string;
}

export const EMPTY_SESSION_DRAFT: SessionDraft = Object.freeze({
  action: "",
  body: "",
});

export function readSessionDraft(sessionId: string): SessionDraft {
  try {
    const parsed = parseDraftObject(
      localStorage.getItem(SESSION_DRAFT_PREFIX + sessionId)
    );
    return {
      action: typeof parsed?.action === "string" ? parsed.action : "",
      body: typeof parsed?.body === "string" ? parsed.body : "",
    };
  } catch {
    return EMPTY_SESSION_DRAFT;
  }
}

export function writeSessionDraft(
  sessionId: string,
  draft: SessionDraft
): void {
  try {
    const hasWords = draft.body.trim() || draft.action.trim();
    replaceDraft(SESSION_DRAFT_PREFIX + sessionId, hasWords ? draft : null);
  } catch {
    // Storage full or blocked: the draft is a convenience.
  }
}

export function clearSessionDraft(sessionId: string): void {
  writeSessionDraft(sessionId, EMPTY_SESSION_DRAFT);
}
