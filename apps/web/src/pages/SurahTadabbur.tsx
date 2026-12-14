import { track } from "@mindfulverse/core/analytics";
import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
import {
  loadSurahAyahs,
  loadSurahInfo,
  loadSurahTafsir,
  loadSurahs,
  loadTafsirIndex,
} from "@mindfulverse/core/data";
import {
  readIntentionDraft,
  writeIntentionDraft,
} from "@mindfulverse/core/drafts";
import {
  CLOUD_COPY,
  getCloudOptIn,
  setCloudOptIn,
  shareFeelings,
} from "@mindfulverse/core/feelingCloud";
import { addEntry, deleteEntry, getEntries } from "@mindfulverse/core/journal";
import {
  getSurahTadabbur,
  recordSurahTadabbur,
} from "@mindfulverse/core/progress";
import {
  EMPTY_REFLECTION,
  FEELINGS,
  firstAnsweredStep,
  hasReflection,
  MAX_FEELINGS,
  NO_FEELING,
  opensAsFreeWrite,
  pickFeeling,
  PROMPT_INTRO,
  PROMPTS,
  reflectionBody,
  stepAnswered,
  toggleNoFeeling,
} from "@mindfulverse/core/reflectionPrompts";
import type { ReflectionDraft } from "@mindfulverse/core/reflectionPrompts";
import { surahJournal } from "@mindfulverse/core/surahJournal";
import {
  loadTadabburDrafts,
  saveTadabburDraft,
} from "@mindfulverse/core/tadabburDrafts";
import { TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import type {
  Ayah,
  SurahInfo,
  SurahMeta,
  SurahTafsir,
} from "@mindfulverse/core/types";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { Diamond, DyeRule, TitlePlate } from "../components/Adire";
import BackLink from "../components/BackLink";
import FeelingCloud from "../components/FeelingCloud";
import IntentionField, { keepIntention } from "../components/IntentionField";
import IntroSections from "../components/IntroSections";
import SurahInBrief from "../components/SurahInBrief";
import SurahReflection from "../components/SurahReflection";
import { coveringAyah } from "../lib/tafsirCovering";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";

import "./checkin.css";
import "./tadabbur.css";
import "./surah-journal.css";

// Motion helpers — transform + opacity only, under 400ms (same approach as
// SessionPlayer). Reduced motion: content simply appears.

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

// Shared bits

// Collapsible commentary for one verse (lazy tafsir fetch, covering-entry).

function VerseCommentary({
  ayah,
  covering,
  ensureTafsir,
  tafsir,
  indexUnavailable,
}: {
  ayah: Ayah;
  covering: number | null;
  ensureTafsir: () => void;
  tafsir: SurahTafsir | null;
  indexUnavailable: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (indexUnavailable) {
    return (
      <p className="muted" style={{ fontSize: ".9rem", margin: 0 }}>
        The commentary isn’t available right now.
      </p>
    );
  }

  if (covering === null) {
    return (
      <p className="muted" style={{ fontSize: ".9rem", margin: 0 }}>
        No commentary for this verse.
      </p>
    );
  }

  const direct = covering === ayah.ayah;
  const text = tafsir ? (tafsir[String(covering)] ?? "") : null;
  const paragraphs = commentaryParagraphs(text);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      ensureTafsir();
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
        {open
          ? "Hide the commentary"
          : direct
            ? "Read the commentary"
            : `Read the commentary (with verse ${covering})`}
      </button>
      {open && (
        <div className="card tafsir stack">
          <p className="eyebrow" style={{ margin: 0 }}>
            {direct
              ? `Ibn Kathir on ${ayah.verseKey}`
              : `Ibn Kathir on the passage from verse ${covering}`}
          </p>
          {text === null ? (
            <p className="muted" style={{ margin: 0 }}>
              Opening the commentary…
            </p>
          ) : paragraphs.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              The commentary isn’t available right now.
            </p>
          ) : (
            <div>
              {paragraphs.map((p, i) => (
                <p key={i} style={{ margin: i === 0 ? 0 : "0.8em 0 0" }}>
                  {p}
                </p>
              ))}
              <p
                className="muted"
                style={{ fontSize: "0.8rem", margin: "1em 0 0" }}
              >
                {TAFSIR_CREDIT}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// The reflection area: four questions, asked one at a time like a
// conversation. Copy and the feelings list live in core so Android matches.

const STEP_COUNT = 4;

function QuestionFields({
  step,
  inputId,
  draft,
  edit,
  replace,
  cloudOptIn,
  onCloudOptIn,
}: {
  step: number;
  inputId: string;
  draft: ReflectionDraft;
  edit: (patch: Partial<ReflectionDraft>) => void;
  replace: (d: ReflectionDraft) => void;
  cloudOptIn: boolean;
  onCloudOptIn: (on: boolean) => void;
}) {
  if (step === 0) {
    const promptId = `${inputId}-prompt`;
    const hintId = `${inputId}-hint`;
    const full = draft.feelings.length >= MAX_FEELINGS;
    return (
      <>
        <p id={promptId} className="tad-prompt" style={{ margin: 0 }}>
          {PROMPTS.feeling}
        </p>
        <p id={hintId} className="muted tad-hint">
          Pick up to three.
        </p>
        <div
          className="ci-chips tad-feelings"
          role="group"
          aria-labelledby={promptId}
          aria-describedby={hintId}
        >
          {FEELINGS.map((word) => {
            const on = draft.feelings.includes(word);
            return (
              <button
                key={word}
                type="button"
                className="ci-chip"
                aria-pressed={on}
                disabled={full && !on}
                onClick={() => replace(pickFeeling(draft, word))}
              >
                {word}
              </button>
            );
          })}
          <button
            type="button"
            className="ci-chip tad-no-feeling"
            aria-pressed={draft.noFeeling}
            onClick={() => replace(toggleNoFeeling(draft))}
          >
            {NO_FEELING}
          </button>
        </div>
        <label className="tad-cloud-opt" htmlFor={`${inputId}-cloud`}>
          <input
            id={`${inputId}-cloud`}
            type="checkbox"
            checked={cloudOptIn}
            aria-describedby={`${inputId}-cloud-help`}
            onChange={(e) => onCloudOptIn(e.target.checked)}
          />
          <span>{CLOUD_COPY.optIn}</span>
        </label>
        <p id={`${inputId}-cloud-help`} className="muted tad-cloud-help">
          {CLOUD_COPY.optInHelp}
        </p>
        <textarea
          id={inputId}
          rows={2}
          value={draft.feelingNote}
          placeholder={PROMPTS.feelingPlaceholder}
          aria-label="Say more about how it made you feel"
          onChange={(e) => edit({ feelingNote: e.target.value })}
          className="tad-input tad-input-short"
        />
      </>
    );
  }
  if (step === 1) {
    return (
      <>
        <label htmlFor={inputId} className="tad-prompt">
          {PROMPTS.reminder}
        </label>
        <textarea
          id={inputId}
          rows={3}
          value={draft.reminder}
          onChange={(e) => edit({ reminder: e.target.value })}
          className="tad-input"
        />
      </>
    );
  }
  if (step === 2) {
    return (
      <>
        <label htmlFor={inputId} className="tad-prompt">
          {PROMPTS.takeaway}
        </label>
        <textarea
          id={inputId}
          rows={3}
          value={draft.takeaway}
          onChange={(e) => edit({ takeaway: e.target.value })}
          className="tad-input"
        />
        <input
          type="text"
          value={draft.action}
          placeholder={PROMPTS.actionPlaceholder}
          aria-label={PROMPTS.actionPlaceholder}
          onChange={(e) => edit({ action: e.target.value })}
          className="tad-input tad-input-line"
        />
      </>
    );
  }
  return (
    <>
      <label htmlFor={inputId} className="tad-prompt">
        {PROMPTS.research}
      </label>
      <textarea
        id={inputId}
        rows={2}
        value={draft.research}
        onChange={(e) => edit({ research: e.target.value })}
        className="tad-input tad-input-short"
      />
    </>
  );
}

function ReflectionArea({
  ayah,
  surah,
  name,
  draft,
  onDraft,
  replacing,
  onReplacing,
}: {
  ayah: Ayah;
  surah: number;
  name: string;
  draft: ReflectionDraft;
  onDraft: (d: ReflectionDraft) => void;
  /** The kept entry being edited, so keeping again replaces it. Held by
   *  the page, so it outlasts moving to another verse and back. */
  replacing: string | null;
  onReplacing: (id: string | null) => void;
}) {
  // What was just kept, shown read-only until the reader edits or moves on.
  const [kept, setKept] = useState<{
    id: string;
    draft: ReflectionDraft;
  } | null>(null);
  const [cloudOptIn, setCloudOptInState] = useState(getCloudOptIn);
  const [saveFailed, setSaveFailed] = useState(false);
  const [step, setStep] = useState(() => firstAnsweredStep(draft));
  const [freeMode, setFreeMode] = useState(() => opensAsFreeWrite(draft));
  const questionRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const editRef = useRef<HTMLButtonElement>(null);

  // The Keep button is gone once kept: hold focus on Edit in its place.
  useEffect(() => {
    if (kept) {
      editRef.current?.focus();
    }
  }, [kept]);

  const last = step === STEP_COUNT - 1;
  const answered = stepAnswered(draft, step);
  const canKeep = hasReflection(draft);

  // After moving between questions, carry focus to the new question's first
  // control (a feeling chip on the first, the text box on the rest).
  useEffect(() => {
    if (!moved.current) {
      return;
    }
    moved.current = false;
    questionRef.current
      ?.querySelector<HTMLElement>("button.ci-chip:not(:disabled), textarea")
      ?.focus();
  }, [step, kept]);

  function go(to: number) {
    moved.current = true;
    setStep(to);
  }

  function edit(patch: Partial<ReflectionDraft>) {
    setSaveFailed(false);
    onDraft({ ...draft, ...patch });
  }

  function replace(next: ReflectionDraft) {
    onDraft(next);
  }

  function switchMode(free: boolean) {
    setFreeMode(free);
    // Focus moves to the first control of the mode just opened.
    setTimeout(() => {
      questionRef.current
        ?.querySelector<HTMLElement>("button.ci-chip:not(:disabled), textarea")
        ?.focus();
    }, 0);
  }

  function keep() {
    if (!canKeep) {
      return;
    }
    let entry;
    try {
      entry = addEntry({
        body: reflectionBody(draft),
        context: { kind: "tadabbur", ref: ayah.verseKey },
        prompt: `Tadabbur on ${ayah.verseKey}`,
      });
    } catch {
      setSaveFailed(true);
      return;
    }
    if (replacing) {
      try {
        deleteEntry(replacing);
      } catch {
        // The new words are saved: keep both rather than save them twice on a retry.
      }
    }
    setSaveFailed(false);
    if (replacing) {
      onReplacing(null);
    }
    track({ context: "tadabbur", type: "journal_save" });
    if (cloudOptIn && draft.feelings.length > 0) {
      // Fire and forget: the entry is already saved, sharing never blocks it.
      void shareFeelings(surah, draft.feelings);
    }
    setKept({ draft, id: entry.id });
    onDraft(EMPTY_REFLECTION);
    setStep(0);
    setFreeMode(false);
  }

  function editKept() {
    if (!kept) {
      return;
    }
    onReplacing(kept.id);
    onDraft(kept.draft);
    setStep(firstAnsweredStep(kept.draft));
    setFreeMode(opensAsFreeWrite(kept.draft));
    setKept(null);
    moved.current = true;
  }

  function changeCloudOptIn(on: boolean) {
    setCloudOptIn(on);
    setCloudOptInState(on);
  }

  const inputId = `tad-q-${ayah.verseKey}`;

  return (
    <div className="stack tad-reflect">
      <DyeRule />
      <p className="eyebrow" style={{ margin: 0 }}>
        Your tadabbur
      </p>
      <p className="muted" style={{ fontSize: ".9rem", margin: 0 }}>
        Sit with {name} {ayah.verseKey}. {PROMPT_INTRO}
      </p>
      {kept ? (
        <div className="tad-kept">
          <p className="tad-kept-status" role="status">
            Kept in your journal ✓
          </p>
          <blockquote className="intention-quote">
            {reflectionBody(kept.draft)}
          </blockquote>
          <button
            ref={editRef}
            type="button"
            className="commentary-open intention-change"
            onClick={editKept}
          >
            Edit
          </button>
        </div>
      ) : (
        <div className="tad-question" ref={questionRef}>
          {freeMode ? (
            <>
              <label htmlFor={`${inputId}-free`} className="tad-prompt">
                {PROMPTS.freeWrite}
              </label>
              <textarea
                id={`${inputId}-free`}
                rows={6}
                value={draft.freeWrite}
                onChange={(e) => edit({ freeWrite: e.target.value })}
                className="tad-input"
              />
              <div className="tad-question-nav">
                <button
                  type="button"
                  className="commentary-open"
                  onClick={() => switchMode(false)}
                >
                  {PROMPTS.freeWriteBack}
                </button>
              </div>
            </>
          ) : (
            <>
              <div
                className="tad-steps"
                role="img"
                aria-label={`Question ${step + 1} of ${STEP_COUNT}`}
              >
                {Array.from({ length: STEP_COUNT }, (_, i) => (
                  <span
                    key={i}
                    className={`tad-step${i === step ? " is-current" : ""}`}
                  />
                ))}
              </div>
              <QuestionFields
                step={step}
                inputId={inputId}
                draft={draft}
                edit={edit}
                replace={replace}
                cloudOptIn={cloudOptIn}
                onCloudOptIn={changeCloudOptIn}
              />
              <div className="tad-question-nav">
                {step > 0 && (
                  <button
                    type="button"
                    className="commentary-open"
                    onClick={() => go(step - 1)}
                  >
                    Previous question
                  </button>
                )}
                <span style={{ flex: 1 }} />
                {!last &&
                  (answered ? (
                    <button
                      type="button"
                      className="commentary-open"
                      onClick={() => go(step + 1)}
                    >
                      Next question
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="commentary-open tad-skip"
                      aria-label="Skip this question"
                      onClick={() => go(step + 1)}
                    >
                      Skip
                    </button>
                  ))}
              </div>
              <div>
                <button
                  type="button"
                  className="commentary-open tad-free-open"
                  onClick={() => switchMode(true)}
                >
                  {PROMPTS.freeWriteOpen}
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {!kept && (
        <div className="tad-keep">
          <button
            type="button"
            className="btn secondary"
            onClick={keep}
            disabled={!canKeep}
          >
            Keep in journal
          </button>
          <span className="muted tad-keep-note" role="status">
            {canKeep ? "Draft saved on this device" : ""}
          </span>
        </div>
      )}
      {saveFailed && !kept && (
        <p className="soft" role="alert" style={{ margin: 0 }}>
          That reflection couldn’t be kept on this device. Your words are still
          here. Try again.
        </p>
      )}
    </div>
  );
}

// The page

type LoadStatus = "loading" | "ready" | "error";

// Keyed on the surah so "Next surah" starts from clean state — no stale ayahs,
// in-flight tafsir or drafts carried over from the previous surah.
export default function SurahTadabbur() {
  const { surah } = useParams<{ surah: string }>();
  return <SurahTadabburPage key={surah} />;
}

function SurahTadabburPage() {
  const { surah } = useParams<{ surah: string }>();
  const [params] = useSearchParams();
  const surahNumber = Number(surah);
  const validSurah =
    Number.isInteger(surahNumber) && surahNumber >= 1 && surahNumber <= 114;

  const [status, setStatus] = useState<LoadStatus>("loading");
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [indexed, setIndexed] = useState<number[]>([]);
  const [indexFailed, setIndexFailed] = useState(false);
  const [meta, setMeta] = useState<SurahMeta | undefined>(undefined);
  const [info, setInfo] = useState<SurahInfo | null>(null);
  const [tafsir, setTafsir] = useState<SurahTafsir | null>(null);
  const tafsirPromise = useRef<Promise<SurahTafsir> | null>(null);

  /** -1 = about screen, 0..count-1 = a verse, count = completion. */
  const [phase, setPhase] = useState(-1);
  const [started, setStarted] = useState(false);
  const [intentionDraft, setIntentionDraft] = useState(() =>
    validSurah ? readIntentionDraft(surahNumber) : ""
  );
  // Restored from storage; every change is written back (saveTadabburDraft),
  // so leaving never loses words and needs no warning.
  const [drafts, setDrafts] = useState<Record<string, ReflectionDraft>>(() =>
    validSurah ? loadTadabburDrafts(surahNumber) : {}
  );
  const [replacing, setReplacing] = useState<Record<string, string | null>>({});
  const reduce = usePrefersReducedMotion();
  // Re-read on every phase change so returning to the about screen offers the
  // latest resume point, not the one from when the page opened.
  const saved = useMemo(
    () => (validSurah ? getSurahTadabbur(surahNumber) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [validSurah, surahNumber, phase]
  );

  useEffect(() => {
    if (!validSurah) {
      return;
    }
    let active = true;
    setStatus("loading");
    setPhase(-1);
    setStarted(false);
    setTafsir(null);
    tafsirPromise.current = null;
    setInfo(null);

    Promise.all([
      loadSurahAyahs(surahNumber),
      loadTafsirIndex().catch<Record<string, number[]> | null>(() => null),
      loadSurahs().catch<SurahMeta[]>(() => []),
    ])
      .then(([ayahData, indexData, surahList]) => {
        if (!active) {
          return;
        }
        setAyahs(ayahData);
        setIndexed(indexData?.[String(surahNumber)] ?? []);
        setIndexFailed(indexData === null);
        setMeta(surahList.find((s) => s.number === surahNumber));
        setStatus("ready");
      })
      .catch(() => {
        if (active) {
          setStatus("error");
        }
      });

    loadSurahInfo(surahNumber)
      .then((d) => {
        if (active && d) {
          setInfo(d);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [validSurah, surahNumber]);

  const name = meta?.name ?? `Surah ${surahNumber}`;

  useEffect(() => {
    document.title = validSurah
      ? `Tadabbur on ${name} | MindfulVerse`
      : "Tadabbur | MindfulVerse";
  }, [validSurah, name]);

  // Deep link (?v=n): start straight at that verse once the surah loads.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (status !== "ready" || deepLinked.current) {
      return;
    }
    deepLinked.current = true;
    const v = Number(params.get("v"));
    if (Number.isInteger(v) && v >= 1 && v <= ayahs.length) {
      begin(v - 1);
    }
    // `begin` is stable enough for this one-shot effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, params, ayahs.length]);

  // Remember this verse: the furthest ayah never regresses, the time always moves.
  useEffect(() => {
    if (status !== "ready" || phase < 0 || ayahs.length === 0) {
      return;
    }
    const a = ayahs[Math.min(phase, ayahs.length - 1)];
    if (a.surah !== surahNumber) {
      return;
    }
    recordSurahTadabbur(surahNumber, a.ayah);
  }, [phase, status, ayahs, surahNumber]);

  // Each verse starts at the top — Next sits below the reflection area.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase]);

  const mounted = useMounted(phase);

  function changeIntentionDraft(d: string) {
    writeIntentionDraft(surahNumber, d);
    setIntentionDraft(d);
  }

  function begin(at: number) {
    keepIntention(surahNumber, name, intentionDraft);
    changeIntentionDraft("");
    if (!started) {
      track({ sessionId: `surah-${surahNumber}`, type: "session_start" });
      setStarted(true);
    }
    setPhase(at);
  }

  /** Fetch the surah's tafsir once, on first request. */
  function ensureTafsir(): void {
    if (!tafsirPromise.current) {
      tafsirPromise.current = loadSurahTafsir(surahNumber)
        .then((t) => {
          setTafsir(t);
          return t;
        })
        .catch(() => {
          tafsirPromise.current = null;
          const empty: SurahTafsir = {};
          setTafsir(empty);
          return empty;
        });
    }
  }

  if (!validSurah) {
    return (
      <div>
        <div className="card stack">
          <h2>That surah isn’t here</h2>
          <p className="muted">That surah doesn’t exist.</p>
          <div>
            <Link to="/sessions" className="btn secondary">
              Tadabbur
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div>
        <p className="muted">Opening the surah…</p>
      </div>
    );
  }

  if (status === "error" || ayahs.length === 0) {
    return (
      <div>
        <div className="card stack">
          <h2>We couldn’t open this surah</h2>
          <p className="muted">Check your connection and try again.</p>
          <div>
            <Link to="/sessions" className="btn secondary">
              Tadabbur
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const count = ayahs.length;

  // About screen: background first, then the way in.
  if (phase < 0) {
    const resumeAyah =
      saved !== null &&
      saved !== undefined &&
      saved.ayah >= 1 &&
      saved.ayah <= count
        ? saved.ayah
        : null;
    const hasPage = !surahJournal(getEntries(), surahNumber).isEmpty;
    return (
      <div className="stack">
        <BackLink to="/sessions">Tadabbur</BackLink>
        <FadeRise show={mounted} reduce={reduce}>
          <div className="stack">
            <TitlePlate surah={surahNumber} name={name} />
            <p className="muted" style={{ margin: "10px 0 0" }}>
              {count} {count === 1 ? "verse" : "verses"}, one at a time.
            </p>
          </div>
        </FadeRise>
        {info && (
          <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 60}>
            <div className="card stack tad-about">
              <p className="eyebrow" style={{ margin: 0 }}>
                About this surah
              </p>
              <IntroSections text={info.text} />
            </div>
          </FadeRise>
        )}
        <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 75}>
          <SurahInBrief surah={surahNumber} ayahCount={count} />
        </FadeRise>
        <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 90}>
          <IntentionField
            surah={surahNumber}
            draft={intentionDraft}
            onDraft={changeIntentionDraft}
          />
        </FadeRise>
        <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 120}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {resumeAyah === null || resumeAyah === undefined ? (
              <button type="button" className="btn" onClick={() => begin(0)}>
                Begin pondering
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => begin(resumeAyah - 1)}
                >
                  Continue from verse {resumeAyah}
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => begin(0)}
                >
                  Start from verse 1
                </button>
              </>
            )}
          </div>
        </FadeRise>
        {hasPage && (
          <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 150}>
            <div>
              <Link to={`/tadabbur/${surahNumber}/journal`} className="sj-link">
                {`Your page on ${name}`}
              </Link>
            </div>
          </FadeRise>
        )}
      </div>
    );
  }

  // Completion screen.
  if (phase >= count) {
    const intention = surahJournal(getEntries(), surahNumber).intention?.body;
    return (
      <div className="stack">
        <FadeRise show={mounted} reduce={reduce}>
          <div className="stack">
            <h1>You’ve sat with all of {name}.</h1>
            <p className="soft">
              {count} {count === 1 ? "verse" : "verses"}, pondered at your own
              pace. May what you wrote stay with you.
            </p>
          </div>
        </FadeRise>
        {intention && (
          <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 30}>
            <div className="intention">
              <p className="eyebrow" style={{ margin: 0 }}>
                You began with:
              </p>
              <blockquote className="intention-quote">{intention}</blockquote>
            </div>
          </FadeRise>
        )}
        <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 45}>
          <SurahReflection surah={surahNumber} ayahCount={count} />
        </FadeRise>
        <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 60}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {surahNumber < 114 && (
              <Link to={`/tadabbur/${surahNumber + 1}`} className="btn">
                Next surah
              </Link>
            )}
            <Link
              to={`/tadabbur/${surahNumber}/journal`}
              className="btn secondary"
            >
              {`See your page on ${name}`}
            </Link>
            <Link to="/sessions" className="btn secondary">
              Tadabbur
            </Link>
          </div>
        </FadeRise>
        <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 90}>
          <FeelingCloud surah={surahNumber} />
        </FadeRise>
      </div>
    );
  }

  // One verse per step.
  const a = ayahs[phase];
  const covering = coveringAyah(indexed, a.ayah);

  return (
    <div className="stack">
      <BackLink to="/sessions">Tadabbur</BackLink>

      <p className="eyebrow" aria-live="polite">
        Verse {phase + 1} of {count}
      </p>

      <FadeRise key={phase} show={mounted} reduce={reduce}>
        <div className="stack">
          <div className="verse" style={{ paddingTop: 0 }}>
            <div className="verse-head">
              <Diamond n={a.ayah} />
              <span className="eyebrow">
                {name}, {a.verseKey}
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

          <VerseCommentary
            ayah={a}
            covering={covering}
            ensureTafsir={ensureTafsir}
            tafsir={tafsir}
            indexUnavailable={indexFailed}
          />

          <ReflectionArea
            key={a.verseKey}
            ayah={a}
            surah={surahNumber}
            name={name}
            draft={drafts[a.verseKey] ?? EMPTY_REFLECTION}
            replacing={replacing[a.verseKey] ?? null}
            onReplacing={(id) =>
              setReplacing((prev) => ({ ...prev, [a.verseKey]: id }))
            }
            onDraft={(d) => {
              saveTadabburDraft(surahNumber, a.verseKey, d);
              setDrafts((prev) => ({ ...prev, [a.verseKey]: d }));
            }}
          />
        </div>
      </FadeRise>

      <div className="tad-nav">
        <button
          type="button"
          className="btn secondary"
          onClick={() => setPhase((p) => Math.max(-1, p - 1))}
        >
          {phase === 0 ? "About this surah" : "Previous verse"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => setPhase((p) => p + 1)}
        >
          {phase + 1 === count ? "Finish" : "Next verse"}
        </button>
      </div>
    </div>
  );
}
