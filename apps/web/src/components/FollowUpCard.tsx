import { track } from "@mindfulverse/core/analytics";
import { loadSessions } from "@mindfulverse/core/data";
import { openFollowUp, writeFollowUpDraft } from "@mindfulverse/core/drafts";
import {
  FOLLOW_UP_ANSWERS,
  FOLLOW_UP_COPY,
  answerFollowUp,
  loadFollowUpState,
  saveFollowUpState,
  skipFollowUp,
} from "@mindfulverse/core/followUps";
import type { DueFollowUp, FollowUpAnswer } from "@mindfulverse/core/followUps";
import { getEntries, JOURNAL_SAVED_EVENT } from "@mindfulverse/core/journal";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import { useEffect, useId, useRef, useState } from "react";

import "./follow-up.css";
import SaveFailed from "./SaveFailed";

const ACK_HOLD_MS = 2400;
const ACK_FADE_MS = 600;

type Phase = "ask" | "note" | "kept" | "gone";

function headingFor(
  due: DueFollowUp,
  surahNames: Map<number, string>,
  sessionTitles: Map<string, string>
): string {
  if (due.kind === "session") {
    return sessionTitles.get(due.ref) ?? "A session you sat with";
  }
  const surahName = surahNames.get(Number(due.ref.split(":")[0]));
  return surahName ? `${surahName} ${due.ref}` : due.ref;
}

export default function FollowUpCard({
  surahNames,
}: {
  surahNames: Map<number, string>;
}) {
  const [opened] = useState(() => openFollowUp());
  const [due, setDue] = useState<DueFollowUp | null>(opened.due);
  const firstPhase: Phase = opened.draft ? "note" : "ask";
  const [phase, setPhase] = useState<Phase>(firstPhase);
  const phaseRef = useRef<Phase>(firstPhase);
  phaseRef.current = phase;
  const keptRef = useRef<HTMLParagraphElement>(null);
  const [answer, setAnswer] = useState<FollowUpAnswer | null>(
    opened.draft?.answer ?? null
  );
  const [note, setNote] = useState(opened.draft?.note ?? "");
  const [saveFailed, setSaveFailed] = useState(false);
  const [fading, setFading] = useState(false);
  const noteId = useId();
  const questionId = useId();
  const shown = useRef(new Set<string>());
  const verseKey = due?.verseKey;
  const sessionId = due?.kind === "session" ? due.ref : null;
  const [sessionTitles, setSessionTitles] = useState<Map<string, string>>(
    () => new Map()
  );

  useEffect(() => {
    if (!sessionId) {
      return;
    }
    let alive = true;
    loadSessions()
      .then((sessions) => {
        if (alive) {
          setSessionTitles(new Map(sessions.map((x) => [x.id, x.title])));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [sessionId]);

  useEffect(() => {
    if (verseKey && !shown.current.has(verseKey)) {
      shown.current.add(verseKey);
      track({ type: "followup_shown", verseKey });
    }
  }, [verseKey]);

  // Entries can arrive after first render (cold-load sync, another device):
  // while still asking, re-pick what is due. Never mid-note or after answering.
  useEffect(() => {
    function recheck() {
      if (phaseRef.current !== "ask") {
        return;
      }
      const { due: next, draft } = openFollowUp();
      setDue((prev) => (prev?.entry.id === next?.entry.id ? prev : next));
      if (draft) {
        setAnswer(draft.answer);
        setNote(draft.note);
        setPhase("note");
      }
    }
    const off = onSyncStatus((s) => {
      if (s === "synced") {
        recheck();
      }
    });
    window.addEventListener(JOURNAL_SAVED_EVENT, recheck);
    return () => {
      off();
      window.removeEventListener(JOURNAL_SAVED_EVENT, recheck);
    };
  }, []);

  useEffect(() => {
    if (phase === "kept") {
      keptRef.current?.focus();
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== "kept") {
      return;
    }
    const hold = window.setTimeout(() => setFading(true), ACK_HOLD_MS);
    const done = window.setTimeout(
      () => setPhase("gone"),
      ACK_HOLD_MS + ACK_FADE_MS
    );
    return () => {
      window.clearTimeout(hold);
      window.clearTimeout(done);
    };
  }, [phase]);

  if (!due || phase === "gone") {
    return null;
  }

  const heading = headingFor(due, surahNames, sessionTitles);

  function skip() {
    if (!due) {
      return;
    }
    const now = new Date();
    saveFollowUpState(skipFollowUp(loadFollowUpState(), due.entry.id, now));
    writeFollowUpDraft(due.entry.id, null);
    track({ type: "followup_skipped" });
    setPhase("gone");
  }

  function editNote(text: string) {
    setNote(text);
    if (due && answer) {
      writeFollowUpDraft(due.entry.id, { answer, note: text });
    }
  }

  function finish(text: string) {
    if (!due || !answer) {
      return;
    }
    // Answered or deleted elsewhere since this card was picked: write nothing.
    const entries = getEntries();
    const stillOpen =
      entries.some((e) => e.id === due.entry.id) &&
      !entries.some(
        (e) => e.context?.kind === "followup" && e.context.ref === due.entry.id
      );
    if (!stillOpen) {
      writeFollowUpDraft(due.entry.id, null);
      setPhase("gone");
      return;
    }
    let next;
    try {
      next = answerFollowUp(
        due,
        answer,
        text,
        new Date(),
        loadFollowUpState(),
        due.kind === "session" ? sessionTitles.get(due.ref) : undefined
      );
    } catch {
      setSaveFailed(true);
      return;
    }
    saveFollowUpState(next);
    writeFollowUpDraft(due.entry.id, null);
    track({ type: "followup_answered", answer });
    setPhase("kept");
  }

  return (
    <section
      aria-label="Follow-up"
      className={`card followup${phase === "kept" ? "" : " fade-rise"}${fading ? " leaving" : ""}`}
    >
      {phase === "kept" ? (
        <p
          ref={keptRef}
          tabIndex={-1}
          role="status"
          className="soft"
          style={{ margin: 0, outline: "none" }}
        >
          Kept. May it stay with you.
        </p>
      ) : (
        <>
          <p className="eyebrow">A week on</p>
          <h2 className="followup-title">{heading}</h2>
          <p className="soft" style={{ margin: "0 0 4px" }}>
            You wrote:
          </p>
          <p className="followup-quote">“{due.action}”</p>

          {phase === "ask" ? (
            <>
              <p id={questionId} className="followup-question">
                {FOLLOW_UP_COPY.question}
              </p>
              <div
                className="followup-answers"
                role="group"
                aria-labelledby={questionId}
              >
                {FOLLOW_UP_ANSWERS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    className="btn secondary"
                    onClick={() => {
                      setAnswer(a);
                      setPhase("note");
                    }}
                  >
                    {a}
                  </button>
                ))}
              </div>
              <div className="followup-quiet">
                <button type="button" className="btn ghost" onClick={skip}>
                  {FOLLOW_UP_COPY.later}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="soft" style={{ margin: "0 0 8px" }}>
                {`${FOLLOW_UP_COPY.question} ${answer}`}
              </p>
              <label className="field" htmlFor={noteId}>
                <span className="field-label">{FOLLOW_UP_COPY.note}</span>
                <textarea
                  id={noteId}
                  className="field-input"
                  rows={3}
                  value={note}
                  onChange={(e) => editNote(e.target.value)}
                />
              </label>
              <div className="followup-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => finish(note)}
                >
                  {FOLLOW_UP_COPY.keep}
                </button>
              </div>
              {saveFailed && <SaveFailed />}
            </>
          )}
        </>
      )}
    </section>
  );
}
