import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
import {
  loadSurahAyahs,
  loadSurahInfo,
  loadSurahSaadi,
  loadSurahTafsir,
  loadSurahs,
  loadSurahTafsirIndexes,
} from "@mindfulverse/core/data";
import type { SurahTafsirIndexes } from "@mindfulverse/core/data";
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
  recordSurahTadabbur,
  surahResumeAyah,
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
import {
  draftToAddWords,
  viewReflection,
} from "@mindfulverse/core/reflectionView";
import { surahJournal } from "@mindfulverse/core/surahJournal";
import {
  arabicSurahName,
  revelationPlace,
} from "@mindfulverse/core/surahNames";
import {
  loadTadabburDrafts,
  saveTadabburDraft,
} from "@mindfulverse/core/tadabburDrafts";
import { SAADI_CREDIT, TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import {
  tafsirGroup,
  tafsirHeading,
  tafsirOpenLabel,
} from "@mindfulverse/core/tafsirGroup";
import type {
  Ayah,
  SurahInfo,
  SurahMeta,
  SurahSaadi,
  SurahTafsir,
} from "@mindfulverse/core/types";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import BackBar from "../components/BackBar";
import Cartouche from "../components/Cartouche";
import { ReflectionText } from "../components/EntryBody";
import { FadeRise, useMounted } from "../components/FadeRise";
import FeelingCloud from "../components/FeelingCloud";
import IntentionField, { keepIntention } from "../components/IntentionField";
import IntroSections from "../components/IntroSections";
import SaveFailed from "../components/SaveFailed";
import { StarMark, StarPattern } from "../components/Star";
import SurahInBrief from "../components/SurahInBrief";
import SurahReflection from "../components/SurahReflection";
import {
  CommentaryOffline,
  CommentaryParagraph,
  SaadiText,
  TafsirChoiceTabs,
  tafsirName,
  useTafsirChoice,
} from "../components/TafsirChoice";
import TafsirGroup from "../components/TafsirGroup";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";
import { scrollToTop } from "../lib/useScrollPlace";

import "./checkin.css";
import "./tadabbur.css";
import "./surah-journal.css";

// Shared bits

// Collapsible commentary for one verse (lazy tafsir fetch, covering-entry):
// Ibn Kathir in English or as-Sa'di in Arabic, the same choice as Deeper look.

function VerseCommentary({
  ayah,
  ayahs,
  indexes,
  retryIndexes,
  ensureTafsir,
  tafsir,
  tafsirFailed,
}: {
  ayah: Ayah;
  /** The whole surah, to name the verses explained together. */
  ayahs: Ayah[];
  /** The verses that start an entry in each tafsir, read with the page so
   *  the button's label is right from the first paint. */
  indexes: SurahTafsirIndexes;
  retryIndexes: () => void;
  ensureTafsir: () => void;
  tafsir: SurahTafsir | null;
  tafsirFailed: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [choice, choose] = useTafsirChoice();
  const isSaadi = choice === "saadi";
  const [saadi, setSaadi] = useState<SurahSaadi | null>(null);
  const [saadiFailed, setSaadiFailed] = useState(false);
  const [saadiAttempt, setSaadiAttempt] = useState(0);

  // As-Sa'di's surah file, once it is open on as-Sa'di (cached by core).
  useEffect(() => {
    if (!(open && isSaadi)) {
      return;
    }
    let live = true;
    setSaadiFailed(false);
    loadSurahSaadi(ayah.surah)
      .then((t) => live && setSaadi(t))
      .catch(() => live && setSaadiFailed(true));
    return () => {
      live = false;
    };
  }, [open, isSaadi, ayah.surah, saadiAttempt]);

  const indexed = isSaadi ? indexes.saadi : indexes.ibnKathir;
  if (indexed === null) {
    return <CommentaryOffline onRetry={retryIndexes} />;
  }

  const group = tafsirGroup(indexed, ayahs, ayah.ayah);
  if (!isSaadi && group.length === 0) {
    return (
      <p className="muted" style={{ fontSize: ".9rem", margin: 0 }}>
        No commentary for this verse.
      </p>
    );
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !isSaadi) {
      ensureTafsir();
    }
  }

  function pick(next: typeof choice) {
    choose(next);
    if (open && next === "ibn-kathir") {
      ensureTafsir();
    }
  }

  const missing = (
    <p className="muted" style={{ margin: 0 }}>
      No commentary for this verse.
    </p>
  );
  const opening = (
    <p className="muted" style={{ margin: 0 }}>
      Opening the commentary…
    </p>
  );

  let body: ReactNode;
  if (isSaadi) {
    const entry = group[0] ? saadi?.[String(group[0].ayah)] : undefined;
    if (saadiFailed) {
      body = (
        <CommentaryOffline onRetry={() => setSaadiAttempt((n) => n + 1)} />
      );
    } else if (!saadi) {
      body = opening;
    } else if (entry) {
      body = (
        <div>
          <SaadiText entry={entry} />
          <p className="muted tafsir-credit">{SAADI_CREDIT}</p>
        </div>
      );
    } else {
      body = missing;
    }
  } else {
    const text = tafsir ? (tafsir[String(group[0].ayah)] ?? "") : null;
    const paragraphs = commentaryParagraphs(text);
    if (tafsirFailed) {
      body = <CommentaryOffline onRetry={ensureTafsir} />;
    } else if (text === null) {
      body = opening;
    } else if (paragraphs.length === 0) {
      body = missing;
    } else {
      body = (
        <div>
          {paragraphs.map((p, i) => (
            <CommentaryParagraph
              key={i}
              text={p}
              style={{ margin: i === 0 ? 0 : "0.8em 0 0" }}
            />
          ))}
          <p
            className="muted"
            style={{ fontSize: "0.8rem", margin: "1em 0 0" }}
          >
            {TAFSIR_CREDIT}
          </p>
        </div>
      );
    }
  }

  return (
    <div className="stack">
      <button
        type="button"
        className="commentary-open tad-word"
        onClick={toggle}
        aria-expanded={open}
      >
        {open ? "Hide the commentary" : tafsirOpenLabel(group)}
      </button>
      {open && (
        <div className="tafsir stack">
          <TafsirChoiceTabs choice={choice} onChoose={pick} />
          <p className="eyebrow" style={{ margin: 0 }}>
            {tafsirHeading(group, tafsirName(choice))}
          </p>
          <TafsirGroup group={group} />
          {body}
        </div>
      )}
    </div>
  );
}

// The reflection area: four questions, asked one at a time like a
// conversation. Copy and the feelings list live in core so Android matches.

const STEP_COUNT = 4;
const STEPS = [0, 1, 2, 3];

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
          className="ci-words"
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
                className="ci-word"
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
            className="ci-word"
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
}: {
  ayah: Ayah;
  surah: number;
  name: string;
  draft: ReflectionDraft;
  onDraft: (d: ReflectionDraft) => void;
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
  const toWords = useRef(false);
  const editRef = useRef<HTMLButtonElement>(null);

  // The Keep button is gone once kept: hold focus on Edit in its place.
  useEffect(() => {
    if (kept) {
      editRef.current?.focus();
    }
  }, [kept]);

  const last = step === STEP_COUNT - 1;
  const answered = stepAnswered(draft, step);
  const answeredCount = STEPS.filter((i) => stepAnswered(draft, i)).length;
  const canKeep = hasReflection(draft);

  // After moving between questions, carry focus to the new question's first
  // control (a feeling chip on the first, the text box on the rest).
  useEffect(() => {
    if (!moved.current) {
      return;
    }
    moved.current = false;
    const first = toWords.current
      ? "textarea"
      : "button.ci-word:not(:disabled), textarea";
    toWords.current = false;
    questionRef.current?.querySelector<HTMLElement>(first)?.focus();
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
        ?.querySelector<HTMLElement>("button.ci-word:not(:disabled), textarea")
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
    if (draft.replaces) {
      try {
        deleteEntry(draft.replaces);
      } catch {
        // The new words are saved: keep both rather than save them twice on a retry.
      }
    }
    recordSurahTadabbur(surah, ayah.ayah);
    setSaveFailed(false);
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
    onDraft({ ...kept.draft, replaces: kept.id });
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

  if (kept) {
    const view = viewReflection(reflectionBody(kept.draft));
    return (
      <section
        className="reflection-card tad-kept"
        aria-label="Your reflection"
      >
        <div className="reflection-head">
          <p className="eyebrow">Your reflection</p>
          <button
            ref={editRef}
            type="button"
            className="link-btn"
            aria-label="Edit your reflection"
            onClick={editKept}
          >
            Edit
          </button>
        </div>
        <ReflectionText view={view} />
        {view.words.length === 0 && (
          <button
            type="button"
            className="link-btn tad-add-words"
            onClick={() => {
              toWords.current = true;
              editKept();
            }}
          >
            Add a few words
          </button>
        )}
        <p className="muted tad-kept-status" role="status">
          Kept in your journal ✓
        </p>
      </section>
    );
  }

  return (
    <div className="stack tad-section">
      <p className="eyebrow" style={{ margin: 0 }}>
        Your tadabbur
      </p>
      <p className="muted" style={{ fontSize: ".9rem", margin: 0 }}>
        Sit with {name} {ayah.verseKey}. {PROMPT_INTRO}
      </p>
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
              aria-label={`Question ${step + 1} of ${STEP_COUNT}${
                answeredCount > 0 ? `, ${answeredCount} answered` : ""
              }`}
            >
              {STEPS.map((i) => (
                <StarMark
                  key={i}
                  n=""
                  size={24}
                  tone={
                    i === step
                      ? "today"
                      : stepAnswered(draft, i)
                        ? "done"
                        : "todo"
                  }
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
      <div className="tad-keep">
        <button
          type="button"
          className="link-btn tad-word"
          onClick={keep}
          disabled={!canKeep}
        >
          Keep in journal
        </button>
        <span className="muted tad-keep-note" role="status">
          {canKeep ? "Draft saved on this device" : ""}
        </span>
      </div>
      {saveFailed && <SaveFailed />}
    </div>
  );
}

const TITLE_COLUMNS = 4;

/** The surah's name between two bands of stars, which the page edge cuts. */
function SurahTitle({ surah, name }: { surah: number; name: string }) {
  const arabic = arabicSurahName(surah);
  const details = [`Surah ${surah}`, revelationPlace(surah)]
    .filter(Boolean)
    .join(", ");
  return (
    <header className="tad-title">
      <div className="tad-title-side">
        <StarPattern
          columns={TITLE_COLUMNS}
          rows={2}
          pitch={65}
          opacity={(column) => (column === TITLE_COLUMNS - 1 ? 0.6 : 1)}
        />
      </div>
      <div className="tad-title-text">
        {arabic ? (
          <div className="tad-title-ar" lang="ar" dir="rtl" aria-hidden="true">
            {arabic}
          </div>
        ) : null}
        <h1>{name}</h1>
        <p className="soft">{details}</p>
      </div>
      <div className="tad-title-side">
        <StarPattern
          columns={TITLE_COLUMNS}
          rows={2}
          pitch={65}
          opacity={(column) => (column === 0 ? 0.6 : 1)}
        />
      </div>
    </header>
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
  const [indexes, setIndexes] = useState<SurahTafsirIndexes>({
    ibnKathir: [],
    saadi: [],
  });
  const [meta, setMeta] = useState<SurahMeta | undefined>(undefined);
  const [info, setInfo] = useState<SurahInfo | null>(null);
  const [tafsir, setTafsir] = useState<SurahTafsir | null>(null);
  const [tafsirFailed, setTafsirFailed] = useState(false);
  const tafsirPromise = useRef<Promise<SurahTafsir> | null>(null);

  /** -1 = about screen, 0..count-1 = a verse, count = completion. */
  const [phase, setPhase] = useState(-1);
  const [intentionDraft, setIntentionDraft] = useState(() =>
    validSurah ? readIntentionDraft(surahNumber) : ""
  );
  // Restored from storage; every change is written back (saveTadabburDraft),
  // so leaving never loses words and needs no warning.
  const [drafts, setDrafts] = useState<Record<string, ReflectionDraft>>(() =>
    validSurah ? loadTadabburDrafts(surahNumber) : {}
  );
  // "Add a few words" in the journal: open that reflection to add to, unless
  // there is already a draft on the verse.
  const editId = params.get("edit");
  const [editOpened, setEditOpened] = useState(false);
  if (!editOpened) {
    setEditOpened(true);
    const verseKey = `${surahNumber}:${params.get("v") ?? ""}`;
    const draft = draftToAddWords(getEntries(), editId, verseKey);
    if (draft && !drafts[verseKey]) {
      setDrafts({ ...drafts, [verseKey]: draft });
    }
  }
  const reduce = usePrefersReducedMotion();
  // Re-read on every phase change so returning to the about screen offers the
  // latest resume point, not the one from when the page opened.
  const saved = useMemo(
    () => (validSurah ? surahResumeAyah(surahNumber) : null),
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
    setTafsir(null);
    setTafsirFailed(false);
    tafsirPromise.current = null;
    setInfo(null);

    Promise.all([
      loadSurahAyahs(surahNumber),
      loadSurahTafsirIndexes(surahNumber),
      loadSurahs().catch<SurahMeta[]>(() => []),
    ])
      .then(([ayahData, indexData, surahList]) => {
        if (!active) {
          return;
        }
        setAyahs(ayahData);
        setIndexes(indexData);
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

  // Remember the verse moved to. Opening one verse for a look isn't counted;
  // writing on it is (see keep).
  const lastPhase = useRef(-1);
  useEffect(() => {
    const from = lastPhase.current;
    lastPhase.current = phase;
    if (from < 0 || phase < 0 || from === phase) {
      return;
    }
    const a = ayahs[Math.min(phase, ayahs.length - 1)];
    if (a?.surah !== surahNumber) {
      return;
    }
    recordSurahTadabbur(surahNumber, a.ayah, phase >= ayahs.length);
  }, [phase, ayahs, surahNumber]);

  // Each verse starts at the top — Next sits below the reflection area.
  useEffect(() => {
    scrollToTop();
  }, [phase]);

  const mounted = useMounted(phase);

  function changeIntentionDraft(d: string) {
    writeIntentionDraft(surahNumber, d);
    setIntentionDraft(d);
  }

  function begin(at: number) {
    try {
      keepIntention(surahNumber, name, intentionDraft);
      changeIntentionDraft("");
    } catch {
      // Storage is full or blocked: the draft stays, and the surah still opens.
    }
    setPhase(at);
  }

  /** Fetch the surah's tafsir once, on first request. */
  function ensureTafsir(): void {
    if (!tafsirPromise.current) {
      setTafsirFailed(false);
      tafsirPromise.current = loadSurahTafsir(surahNumber)
        .then((t) => {
          setTafsir(t);
          return t;
        })
        .catch(() => {
          tafsirPromise.current = null;
          setTafsirFailed(true);
          const empty: SurahTafsir = {};
          return empty;
        });
    }
  }

  /** Read both tafsir indexes again, after one couldn't be read. */
  function retryIndexes(): void {
    void loadSurahTafsirIndexes(surahNumber).then(setIndexes);
  }

  if (!validSurah) {
    return (
      <div>
        <div className="stack">
          <h2>That surah isn’t here</h2>
          <p className="muted">That surah doesn’t exist.</p>
          <div>
            <Link to="/sessions" className="link-btn tad-word">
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
        <div className="stack">
          <h2>We couldn’t open this surah</h2>
          <p className="muted">Check your connection and try again.</p>
          <div>
            <Link to="/sessions" className="link-btn tad-word">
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
    const resumeAyah = saved !== null && saved <= count ? saved : null;
    const hasPage = !surahJournal(getEntries(), surahNumber).isEmpty;
    return (
      <div className="stack">
        <BackBar to="/sessions" title={name}>
          Tadabbur
        </BackBar>
        <FadeRise show={mounted} reduce={reduce}>
          <div className="stack">
            <SurahTitle surah={surahNumber} name={name} />
            <p className="muted tad-count">
              {count} {count === 1 ? "verse" : "verses"}, one at a time.
            </p>
          </div>
        </FadeRise>
        {info && (
          <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 60}>
            <div className="stack">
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
          <div className="tad-nav">
            {resumeAyah === null || resumeAyah === undefined ? (
              <Cartouche onClick={() => begin(0)}>Begin pondering</Cartouche>
            ) : (
              <>
                <Cartouche onClick={() => begin(resumeAyah - 1)}>
                  {`Continue from verse ${resumeAyah}`}
                </Cartouche>
                {resumeAyah > 1 && (
                  <Cartouche second onClick={() => begin(0)}>
                    Start from verse 1
                  </Cartouche>
                )}
              </>
            )}
          </div>
        </FadeRise>
        {hasPage && (
          <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 150}>
            <div>
              <Link
                to={`/tadabbur/${surahNumber}/journal`}
                className="link-btn tad-word"
              >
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
          <SurahReflection
            key={surahNumber}
            surah={surahNumber}
            ayahCount={count}
          />
        </FadeRise>
        <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 60}>
          <div className="tad-nav">
            {surahNumber < 114 && (
              <Cartouche to={`/tadabbur/${surahNumber + 1}`}>
                Next surah
              </Cartouche>
            )}
            <Cartouche second to="/sessions">
              Tadabbur
            </Cartouche>
          </div>
          <Link
            to={`/tadabbur/${surahNumber}/journal`}
            className="link-btn tad-word"
          >
            {`See your page on ${name}`}
          </Link>
        </FadeRise>
        <FadeRise show={mounted} reduce={reduce} delay={reduce ? 0 : 90}>
          <FeelingCloud surah={surahNumber} />
        </FadeRise>
      </div>
    );
  }

  // One verse per step.
  const a = ayahs[phase];

  return (
    <div className="stack">
      <BackBar to="/sessions" title={name}>
        Tadabbur
      </BackBar>

      <p className="sr-only" aria-live="polite">
        Verse {phase + 1} of {count}
      </p>
      <div className="tad-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${(phase + 1) / count})` }} />
      </div>

      <FadeRise key={phase} show={mounted} reduce={reduce}>
        <div className="stack">
          <div className="verse tad-verse">
            <div className="verse-head">
              <StarMark n={a.ayah} />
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
            key={a.verseKey}
            ayah={a}
            ayahs={ayahs}
            indexes={indexes}
            retryIndexes={retryIndexes}
            ensureTafsir={ensureTafsir}
            tafsir={tafsir}
            tafsirFailed={tafsirFailed}
          />

          <ReflectionArea
            key={a.verseKey}
            ayah={a}
            surah={surahNumber}
            name={name}
            draft={drafts[a.verseKey] ?? EMPTY_REFLECTION}
            onDraft={(d) => {
              saveTadabburDraft(surahNumber, a.verseKey, d);
              setDrafts((prev) => ({ ...prev, [a.verseKey]: d }));
            }}
          />
        </div>
      </FadeRise>

      <div className="tad-nav">
        <Cartouche onClick={() => setPhase((p) => p + 1)}>
          {phase + 1 === count ? "Finish" : "Next verse"}
        </Cartouche>
        <Cartouche second onClick={() => setPhase((p) => Math.max(-1, p - 1))}>
          {phase === 0 ? "About this surah" : "Previous verse"}
        </Cartouche>
      </div>
    </div>
  );
}
