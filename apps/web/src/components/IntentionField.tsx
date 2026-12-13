import { track } from "@mindfulverse/core/analytics";
import { addEntry, getEntries } from "@mindfulverse/core/journal";
import {
  composeIntention,
  surahJournal,
} from "@mindfulverse/core/surahJournal";
import { useId, useState } from "react";

import "../pages/tadabbur.css";

function currentIntention(surah: number): string | null {
  return surahJournal(getEntries(), surah).intention?.body ?? null;
}

/** Keeps a typed intention when the reader moves on. True when one was saved. */
export function keepIntention(
  surah: number,
  surahName: string,
  draft: string
): boolean {
  const entry = composeIntention(
    surah,
    surahName,
    draft,
    currentIntention(surah)
  );
  if (!entry) {
    return false;
  }
  addEntry(entry);
  track({ type: "journal_save", context: "intention" });
  return true;
}

/** The draft lives with the page, so Begin and Continue can keep it. */
export default function IntentionField({
  surah,
  draft,
  onDraft,
}: {
  surah: number;
  draft: string;
  onDraft: (draft: string) => void;
}) {
  const [saved] = useState<string | null>(() => currentIntention(surah));
  // A change left unsaved earlier reopens as a change.
  const [editing, setEditing] = useState(
    () => saved !== null && draft.trim() !== "" && draft.trim() !== saved
  );
  const inputId = useId();

  if (saved !== null && !editing) {
    return (
      <div className="intention">
        <p className="eyebrow" style={{ margin: 0 }}>
          Why you’re reading this surah
        </p>
        <blockquote className="intention-quote">{saved}</blockquote>
        <button
          type="button"
          className="commentary-open intention-change"
          onClick={() => {
            onDraft(saved);
            setEditing(true);
          }}
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="intention">
      <label htmlFor={inputId} className="tad-prompt">
        Why are you reading this surah now?
      </label>
      <textarea
        id={inputId}
        rows={3}
        value={draft}
        onChange={(e) => onDraft(e.target.value)}
        className="tad-input"
      />
      {editing && (
        <div className="intention-actions">
          <button
            type="button"
            className="commentary-open intention-change"
            onClick={() => {
              onDraft("");
              setEditing(false);
            }}
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
