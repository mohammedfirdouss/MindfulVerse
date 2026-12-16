import { track } from "@mindfulverse/core/analytics";
import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
import {
  loadSessions,
  loadAyahsByKeys,
  loadSurahAyahs,
  loadSurahs,
  loadSurahTafsir,
  parseVerseKey,
} from "@mindfulverse/core/data";
import { addEntry } from "@mindfulverse/core/journal";
import {
  getSessionProgress,
  recordSessionComplete,
  recordSessionStep,
} from "@mindfulverse/core/progress";
import {
  clearSessionDraft,
  readSessionDraft,
  writeSessionDraft,
} from "@mindfulverse/core/sessionDraft";
import { formatSessionBody } from "@mindfulverse/core/tadabburBody";
import { TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import { tafsirGroup, tafsirHeading } from "@mindfulverse/core/tafsirGroup";
import type {
  Ayah,
  SessionStep,
  TadabburSession,
} from "@mindfulverse/core/types";
import { useEffect, useId, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Link, useParams } from "react-router-dom";

import BackLink from "../components/BackLink";
import FeedbackLink from "../components/FeedbackLink";
import TafsirGroup from "../components/TafsirGroup";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";

// Motion helpers — transform + opacity only, all under 400ms. No index.css edits.

/**
 * Fades + rises its children in when `show` becomes true. Re-triggering is the
 * caller's job: give the wrapper a `key` and flip `show` on mount so each step
 * plays the entrance fresh. When reduced motion is requested, no transform is
 * applied — content simply appears.
 */
function FadeRise({
  show,
  delay = 0,
  reduce,
  children,
  style,
}: {
  show: boolean;
  delay?: number;
  reduce: boolean;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const hidden = !show && !reduce;
  const motion: CSSProperties = reduce
    ? {}
    : {
        opacity: show ? 1 : 0,
        transform: hidden ? "translateY(8px)" : "translateY(0)",
        transition: `opacity .34s var(--ease-out) ${delay}ms, transform .34s var(--ease-out) ${delay}ms`,
      };
  return <div style={{ ...motion, ...style }}>{children}</div>;
}

/** Fires once after mount so a CSS transition has a start and end frame. */
function useMounted(resetKey: unknown): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(false);
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, [resetKey]);
  return mounted;
}

// Session loading

type LoadStatus =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "notfound" }
  | { kind: "ready"; session: TadabburSession };

export default function SessionPlayer() {
  const { id } = useParams<{ id: string }>();
  const [status, setStatus] = useState<LoadStatus>({ kind: "loading" });

  // SessionFlow names the tab once the session is known.
  useEffect(() => {
    if (status.kind !== "ready") {
      document.title = "Tadabbur | MindfulVerse";
    }
  }, [status.kind]);

  useEffect(() => {
    let alive = true;
    loadSessions()
      .then((sessions) => {
        if (!alive) {
          return;
        }
        const session = sessions.find((s) => s.id === id);
        setStatus(session ? { kind: "ready", session } : { kind: "notfound" });
      })
      .catch(() => {
        if (alive) {
          setStatus({ kind: "error" });
        }
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (status.kind === "loading") {
    return (
      <div>
        <p className="muted">Opening this session…</p>
      </div>
    );
  }

  if (status.kind === "error") {
    return (
      <div>
        <div className="card stack">
          <h2>We couldn’t open this session</h2>
          <p className="muted">Check your connection and try again.</p>
          <Link to="/sessions" className="btn secondary">
            Tadabbur
          </Link>
        </div>
      </div>
    );
  }

  if (status.kind === "notfound") {
    return (
      <div>
        <div className="card stack">
          <h2>This theme isn’t here</h2>
          <p className="muted">Choose another one in Tadabbur.</p>
          <Link to="/sessions" className="btn secondary">
            Tadabbur
          </Link>
        </div>
      </div>
    );
  }

  return <SessionFlow session={status.session} />;
}

// The guided flow: intro -> steps (one at a time) -> final journal screen

// Phase index: -1 = intro, 0..steps.length-1 = a step, steps.length = final.
function SessionFlow({ session }: { session: TadabburSession }) {
  const [phase, setPhase] = useState<number>(-1);
  const [started, setStarted] = useState(false);
  const reduce = usePrefersReducedMotion();

  // Saved progress, read once when the session opens.
  const saved = useMemo(() => getSessionProgress(session.id), [session.id]);
  const wasCompleted =
    saved?.completedAt !== null && saved?.completedAt !== undefined;
  const stepCount = session.steps.length;
  const resumeStep =
    !wasCompleted && saved !== null && saved !== undefined && saved.step >= 0
      ? Math.min(saved.step, stepCount - 1)
      : undefined;

  const onFinal = phase >= stepCount;
  const mounted = useMounted(phase);

  useEffect(() => {
    document.title = `${session.title} | MindfulVerse`;
  }, [session.title]);

  // Each step starts at the top — Next sits below the step's content.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase]);

  // Remember the furthest step reached (recordSessionStep never regresses).
  useEffect(() => {
    if (phase >= 0 && phase < stepCount) {
      recordSessionStep(session.id, phase);
    }
  }, [phase, stepCount, session.id]);

  function beginSteps(at = 0) {
    if (!started) {
      track({ sessionId: session.id, type: "session_start" });
      setStarted(true);
    }
    setPhase(at);
  }

  // Intro screen
  if (phase < 0) {
    return (
      <div className="stack">
        <BackLink to="/sessions">Tadabbur</BackLink>
        <FadeRise show={mounted} reduce={reduce}>
          <div className="stack">
            <h1>{session.title}</h1>
            <p className="soft">{session.intro}</p>
            <p className="muted" style={{ margin: 0 }}>
              {stepCount} {stepCount === 1 ? "step" : "steps"}, at your own
              pace.
            </p>
            {wasCompleted && (
              <p className="muted" style={{ margin: 0 }}>
                You’ve sat with this one before.
              </p>
            )}
            {resumeStep === null || resumeStep === undefined ? (
              <div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => beginSteps()}
                >
                  Begin
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => beginSteps(resumeStep)}
                >
                  Continue from step {resumeStep + 1}
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => beginSteps()}
                >
                  Start from the beginning
                </button>
              </div>
            )}
          </div>
        </FadeRise>
      </div>
    );
  }

  // Final journal screen
  if (onFinal) {
    return <FinalScreen session={session} reduce={reduce} />;
  }

  // A single step
  const step = session.steps[phase];
  return (
    <div className="stack">
      <BackLink to="/sessions">Tadabbur</BackLink>

      <p className="eyebrow" aria-live="polite">
        Step {phase + 1} of {stepCount}
      </p>

      {/* Keyed by phase + mounted flag so the entrance re-triggers each step. */}
      <FadeRise key={phase} show={mounted} reduce={reduce}>
        <StepView step={step} reduce={reduce} />
      </FadeRise>

      <div style={{ display: "flex", gap: 12 }}>
        <button
          type="button"
          className="btn secondary"
          onClick={() => setPhase((p) => Math.max(-1, p - 1))}
        >
          Back
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => setPhase((p) => p + 1)}
        >
          {phase + 1 === stepCount ? "Finish" : "Next"}
        </button>
      </div>
    </div>
  );
}

// One step: verses (arabic + translation), reflection prompt, optional tafsir

type VerseStatus =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; ayahs: Ayah[] };

/** Surah number -> transliterated name, for verse attributions. */
function useSurahNames(): Map<number, string> {
  const [names, setNames] = useState<Map<number, string>>(new Map());
  useEffect(() => {
    let alive = true;
    loadSurahs()
      .then((list) => {
        if (alive) {
          setNames(new Map(list.map((s) => [s.number, s.name])));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return names;
}

function StepView({ step, reduce }: { step: SessionStep; reduce: boolean }) {
  const [status, setStatus] = useState<VerseStatus>({ kind: "loading" });
  const surahNames = useSurahNames();

  useEffect(() => {
    let alive = true;
    setStatus({ kind: "loading" });
    loadAyahsByKeys(step.verseKeys)
      .then((ayahs) => {
        if (alive) {
          setStatus({ ayahs, kind: "ready" });
        }
      })
      .catch(() => {
        if (alive) {
          setStatus({ kind: "error" });
        }
      });
    return () => {
      alive = false;
    };
  }, [step]);

  // Re-trigger the per-verse stagger whenever the loaded set changes.
  const verseKey =
    status.kind === "ready"
      ? status.ayahs.map((a) => a.verseKey).join(",")
      : status.kind;
  const versesMounted = useMounted(verseKey);

  return (
    <div className="stack">
      {status.kind === "loading" && (
        <p className="muted">Bringing the verses in…</p>
      )}
      {status.kind === "error" && (
        <div className="card">
          <p className="muted">Couldn’t load these verses. Try again.</p>
        </div>
      )}
      {status.kind === "ready" &&
        status.ayahs.map((a, i) => {
          const { surah, ayah } = parseVerseKey(a.verseKey);
          const surahName = surahNames.get(surah);
          return (
            <FadeRise
              key={a.verseKey}
              show={versesMounted}
              reduce={reduce}
              delay={i * 50}
            >
              <div
                className="verse"
                style={{ paddingTop: i === 0 ? 0 : undefined }}
              >
                <div className="verse-head">
                  <span className="roundel">{ayah}</span>
                  <span className="eyebrow">
                    {surahName ? `${surahName} ` : ""}
                    {a.verseKey}
                  </span>
                  <span className="rule" />
                </div>
                <p className="arabic" lang="ar" dir="rtl" style={{ margin: 0 }}>
                  {a.arabic}
                </p>
                <p className="translation" style={{ margin: "12px 0 0" }}>
                  {a.translation}
                </p>
              </div>
            </FadeRise>
          );
        })}

      {step.reflection && (
        <div
          className="card stack"
          style={{
            background: "var(--surface-2)",
            borderColor: "var(--line-strong)",
          }}
        >
          <p className="eyebrow" style={{ margin: 0 }}>
            Sit with this
          </p>
          <p style={{ margin: 0 }}>{step.reflection}</p>
        </div>
      )}

      <TafsirDisclosure verseKeys={step.verseKeys} />
    </div>
  );
}

// Collapsible tafsir for the step's verses

interface TafsirEntry {
  verseKey: string;
  /** The verses the commentary explains together, this one included. */
  group: Ayah[];
  text: string;
}
type TafsirStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; entries: TafsirEntry[] };

/** Show the opening of a long commentary entry, verbatim, with the rest one
 *  tap away. Truncation at a paragraph boundary — never mid-thought, and
 *  never rewritten. Keeps a session feeling guided rather than like homework. */
function TafsirExcerpt({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const paragraphs = commentaryParagraphs(text);

  // Take whole paragraphs until ~700 chars; always at least one.
  let excerptCount = 0;
  let chars = 0;
  for (const p of paragraphs) {
    excerptCount++;
    chars += p.length;
    if (chars > 700) {
      break;
    }
  }
  const isTruncated = excerptCount < paragraphs.length;
  const shown = expanded ? paragraphs : paragraphs.slice(0, excerptCount);

  return (
    <div>
      {shown.map((p, i) => (
        <p key={i} style={{ margin: i === 0 ? 0 : "0.8em 0 0" }}>
          {p}
        </p>
      ))}
      {isTruncated && !expanded && (
        <button
          type="button"
          className="commentary-open"
          style={{ marginTop: 10 }}
          onClick={() => setExpanded(true)}
        >
          Read the full commentary
        </button>
      )}
    </div>
  );
}

function TafsirDisclosure({ verseKeys }: { verseKeys: string[] }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<TafsirStatus>({ kind: "idle" });
  const tafsirSurahNames = useSurahNames();

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next || (status.kind !== "idle" && status.kind !== "error")) {
      return;
    }

    setStatus({ kind: "loading" });
    try {
      const surahs = [
        ...new Set(verseKeys.map((vk) => parseVerseKey(vk).surah)),
      ];
      const maps = await Promise.all(surahs.map((s) => loadSurahTafsir(s)));
      const bySurah = new Map(surahs.map((s, i) => [s, maps[i]]));
      const whole = await Promise.all(surahs.map((s) => loadSurahAyahs(s)));
      const ayahsOf = new Map(surahs.map((s, i) => [s, whole[i]]));
      const entries: TafsirEntry[] = [];
      // Two verses of one passage share an entry; show it once.
      const shown = new Set<string>();
      for (const vk of verseKeys) {
        const { surah, ayah } = parseVerseKey(vk);
        const map = bySurah.get(surah) ?? {};
        // Integer keys come back in ascending order.
        const indexed = Object.keys(map).map(Number);
        const group = tafsirGroup(indexed, ayahsOf.get(surah) ?? [], ayah);
        const id = group[0]?.verseKey;
        const text = id && map[String(group[0].ayah)];
        if (text && !shown.has(id)) {
          shown.add(id);
          entries.push({ group, text, verseKey: vk });
        }
      }
      setStatus({ entries, kind: "ready" });
    } catch {
      setStatus({ kind: "error" });
    }
  }

  return (
    <div className="stack">
      <button
        type="button"
        className="commentary-open"
        onClick={toggle}
        aria-expanded={open}
      >
        {open ? "Hide the commentary" : "Read the commentary"}
      </button>
      {open && (
        <div className="card tafsir stack">
          {status.kind === "loading" && (
            <p className="muted">Fetching the commentary…</p>
          )}
          {status.kind === "error" && (
            <p className="muted">The commentary isn’t available right now.</p>
          )}
          {status.kind === "ready" && status.entries.length === 0 && (
            <p className="muted">There’s no commentary for these verses yet.</p>
          )}
          {status.kind === "ready" &&
            status.entries.map((e) => {
              const { surah, ayah } = parseVerseKey(e.verseKey);
              const surahName = tafsirSurahNames.get(surah);
              return (
                <div key={e.verseKey} className="stack">
                  <div className="verse-head" style={{ marginBottom: 4 }}>
                    <span className="roundel">{ayah}</span>
                    <span className="eyebrow">
                      {surahName ? `${surahName}, ` : ""}
                      {tafsirHeading(e.group)}
                    </span>
                    <span className="rule" />
                  </div>
                  {!e.group.every((a) => verseKeys.includes(a.verseKey)) && (
                    <TafsirGroup group={e.group} />
                  )}
                  <TafsirExcerpt text={e.text} />
                </div>
              );
            })}
          {status.kind === "ready" && status.entries.length > 0 && (
            <p className="muted" style={{ fontSize: "0.8rem" }}>
              {TAFSIR_CREDIT}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// Final screen: journal entry

const textareaStyle: CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "var(--radius)",
  color: "var(--ink)",
  font: "inherit",
  padding: 12,
  resize: "vertical",
  width: "100%",
};

function FinalScreen({
  session,
  reduce,
}: {
  session: TadabburSession;
  reduce: boolean;
}) {
  const [draft] = useState(() => readSessionDraft(session.id));
  const [body, setBody] = useState(draft.body);
  const [action, setAction] = useState(draft.action);
  const [saved, setSaved] = useState(false);
  const actionId = useId();
  const mounted = useMounted("final");

  // Fire session_complete exactly once when the final screen mounts, and
  // remember the completion locally so the session can be resumed as "done".
  useEffect(() => {
    track({ sessionId: session.id, type: "session_complete" });
    recordSessionComplete(session.id);
  }, [session.id]);

  const canSave = useMemo(
    () => body.trim().length > 0 && !saved,
    [body, saved]
  );

  function save() {
    if (!canSave) {
      return;
    }
    addEntry({
      body: formatSessionBody(body, action),
      context: { kind: "session", ref: session.id },
      prompt: session.journalPrompt,
    });
    clearSessionDraft(session.id);
    track({ context: "session", type: "journal_save" });
    setSaved(true);
  }

  return (
    <div className="stack">
      <FadeRise show={mounted} reduce={reduce}>
        <div className="stack">
          <p className="eyebrow">{session.title}</p>
          <h1>A moment to reflect</h1>
        </div>
      </FadeRise>

      <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 60}>
        <div className="card stack">
          <p className="soft" style={{ margin: 0 }}>
            {session.journalPrompt}
          </p>
          {saved ? (
            <div className="stack">
              <p className="soft" style={{ margin: 0 }}>
                Kept in your journal.
              </p>
              <div>
                <Link to="/journal" className="btn secondary">
                  Go to journal
                </Link>
              </div>
            </div>
          ) : (
            <div className="stack">
              <textarea
                aria-label={session.journalPrompt}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  writeSessionDraft(session.id, {
                    action,
                    body: e.target.value,
                  });
                }}
                placeholder="Write what stayed with you…"
                rows={6}
                style={textareaStyle}
              />
              <label htmlFor={actionId} style={{ display: "block" }}>
                <span
                  className="soft"
                  style={{ display: "block", marginBottom: 6 }}
                >
                  What will you do? (optional)
                </span>
                <textarea
                  id={actionId}
                  value={action}
                  onChange={(e) => {
                    setAction(e.target.value);
                    writeSessionDraft(session.id, {
                      action: e.target.value,
                      body,
                    });
                  }}
                  rows={2}
                  style={textareaStyle}
                />
              </label>
              <div>
                <button
                  type="button"
                  className="btn"
                  onClick={save}
                  disabled={!canSave}
                >
                  Save reflection
                </button>
              </div>
            </div>
          )}
        </div>
      </FadeRise>

      {/* Feedback lands best right after an experience, while the opinion
          is fresh. The subject tells us this one came from a session end. */}
      <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 120}>
        <FeedbackLink
          subject="Feedback on a MindfulVerse session"
          label="How was this session? Tell me over email"
        />
      </FadeRise>

      <BackLink to="/sessions">Tadabbur</BackLink>
    </div>
  );
}
