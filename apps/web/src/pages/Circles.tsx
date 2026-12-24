import {
  defaultKhatmStart,
  KHATM_CIRCLE_INTRO,
  KHATM_KIND_LABEL,
  KHATM_PRIVACY_LINE,
  khatmCirclesReady,
  khatmInviteMessage,
  startBaseFor,
  startRange,
  SURAH_KIND_LABEL,
} from "@mindfulverse/core/circleKhatm";
import {
  coveredPassages,
  currentPassage,
  DISCUSSION_QUESTIONS,
  nextPassage,
  portionVerseKeys,
  surahFinished,
  surahPassages,
} from "@mindfulverse/core/circlePortion";
import type { Passage } from "@mindfulverse/core/circlePortion";
import {
  CIRCLE_NAME_MAX,
  circleMembersLine,
  circlesFull,
  clearClosedCircleNames,
  closedCircleNote,
  createCircle,
  deleteCircle,
  fetchCircleHistory,
  finishedSurahs,
  getClosedCircleNames,
  getJoinedCircles,
  isKhatmCircle,
  joinCircle,
  KHATM_PLAN,
  leaveCircle,
  listMyCircles,
  MAX_JOINED_CIRCLES,
  onJoinedCircleChange,
  refreshJoinedCircles,
  updateCircle,
} from "@mindfulverse/core/circles";
import type {
  Circle,
  CircleDraft,
  SurahCircle,
} from "@mindfulverse/core/circles";
import { loadSurahs, loadThemes } from "@mindfulverse/core/data";
import { passageLine } from "@mindfulverse/core/surahReflection";
import { useAccount } from "@mindfulverse/core/sync/auth";
import type { SurahMeta } from "@mindfulverse/core/types";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";

import { ChevronIcon } from "../components/Adire";
import Cartouche from "../components/Cartouche";
import CirclePassages from "../components/CirclePassages";
import CircleQr from "../components/CircleQr";
import CircleRead from "../components/CircleRead";
import {
  KhatmCircleBody,
  KhatmStartField,
  useKhatmToday,
} from "../components/KhatmCircle";
import MainAction from "../components/MainAction";
import { StarMark } from "../components/Star";
import TafsirDisclosure from "../components/TafsirDisclosure";
import { useCircleCounts } from "../lib/useCircleCounts";
import type { CircleCounts } from "../lib/useCircleCounts";
import {
  checkCircleForm,
  CIRCLES_INTRO,
  circleShareMessage,
  circleShareUrl,
  circleSummary,
  FINISHED_SURAH,
  passagePlace,
  portionValue,
  PRIVACY_LINE,
  whatsappUrl,
} from "./circles-view";
import type { CircleFormValues } from "./circles-view";
import { circleStartPath, surahLabel } from "./home-lead";

import "./circles.css";
import "./khatm.css";

type SurahMap = Map<number, SurahMeta>;
type PassageMap = Map<number, Passage[]>;

const FULL_NOTE = `You can be in up to ${MAX_JOINED_CIRCLES} circles. Leave one to add this one.`;

const COPIED_MS = 2000;
const DEFAULT_SURAH = 18;

function nameOf(surahs: SurahMap, surah: number): string {
  return surahLabel(surah, surahs.get(surah));
}

function toValues(circle: Circle | null): CircleFormValues {
  const surahCircle = circle && !isKhatmCircle(circle) ? circle : null;
  return {
    name: circle?.name ?? "",
    portion: surahCircle ? portionValue(surahCircle) : "",
    surah: String(surahCircle?.surah ?? DEFAULT_SURAH),
  };
}

type Kind = "surah" | "khatm";
const KINDS: [Kind, string][] = [
  ["surah", SURAH_KIND_LABEL],
  ["khatm", KHATM_KIND_LABEL],
];

function CircleForm({
  initial,
  surahs,
  passages,
  submitLabel,
  main,
  khatmReady = false,
  onSubmit,
  onCancel,
}: {
  initial: Circle | null;
  surahs: SurahMap;
  passages: PassageMap;
  submitLabel: string;
  /** Whether it has the page's one pointed button. */
  main: boolean;
  /** Whether a new circle can be a khatm circle: the server has them. */
  khatmReady?: boolean;
  onSubmit: (draft: CircleDraft) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const id = useId();
  const today = useKhatmToday();
  const [values, setValues] = useState<CircleFormValues>(() =>
    toValues(initial)
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initialKhatm = initial && isKhatmCircle(initial) ? initial : null;
  const [chosenKind, setKind] = useState<Kind>(
    initialKhatm ? "khatm" : "surah"
  );
  // An existing circle stays the kind it is.
  const kind = initial || khatmReady ? chosenKind : "surah";
  const [base] = useState(() =>
    initialKhatm
      ? startBaseFor(initialKhatm.startDay)
      : defaultKhatmStart(today)
  );
  const [startDay, setStartDay] = useState(
    () => initialKhatm?.startDay ?? base
  );
  const range = startRange(base, initialKhatm?.startDay);
  const surahPassageList = passages.get(Number(values.surah)) ?? [];
  // Keep a portion that isn't one of the surah's passages (an older focus
  // verse, say) as its own choice, so editing never drops it silently.
  const keepsOwn =
    values.portion !== "" &&
    !surahPassageList.some(
      (p) =>
        portionValue({
          verse: p.from,
          verseEnd: p.to === p.from ? null : p.to,
        }) === values.portion
    );

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (kind === "khatm") {
      const name = values.name.trim();
      if (name === "") {
        setError("Give the circle a name.");
        return;
      }
      setBusy(true);
      setError(null);
      const failure = await onSubmit({ name, plan: KHATM_PLAN, startDay });
      setBusy(false);
      setError(failure);
      return;
    }
    const checked = checkCircleForm(values, (s) => surahs.get(s)?.ayahCount);
    if (!checked.ok) {
      setError(checked.message);
      return;
    }
    setBusy(true);
    setError(null);
    const failure = await onSubmit(checked.draft);
    setBusy(false);
    setError(failure);
  }

  const set = (key: keyof CircleFormValues) => (value: string) =>
    setValues((v) => ({ ...v, [key]: value }));

  return (
    <form className="circle-form" onSubmit={(e) => void submit(e)}>
      {!initial && khatmReady && (
        <fieldset className="khatm-tabs circle-kind">
          <legend className="sr-only">What the circle reads</legend>
          <div>
            {KINDS.map(([value, text]) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`${id}-kind`}
                  checked={kind === value}
                  onChange={() => setKind(value)}
                />
                <span>
                  <b>{text}</b>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <label className="field" htmlFor={`${id}-name`}>
        <span className="field-label">Circle name</span>
        <input
          id={`${id}-name`}
          className="field-input"
          value={values.name}
          maxLength={CIRCLE_NAME_MAX}
          placeholder="Friday friends"
          autoComplete="off"
          onChange={(e) => set("name")(e.target.value)}
        />
      </label>
      {kind === "khatm" ? (
        <KhatmStartField
          day={startDay}
          today={today}
          range={range}
          onChange={setStartDay}
        />
      ) : (
        <>
          <label className="field" htmlFor={`${id}-surah`}>
            <span className="field-label">Surah</span>
            <select
              id={`${id}-surah`}
              className="field-input"
              value={values.surah}
              disabled={surahs.size === 0}
              onChange={(e) =>
                setValues((v) => ({ ...v, portion: "", surah: e.target.value }))
              }
            >
              {surahs.size === 0 ? (
                <option value={values.surah}>Loading surahs…</option>
              ) : (
                [...surahs.values()].map((s) => (
                  <option key={s.number} value={String(s.number)}>
                    {s.number}. {s.name}
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="field" htmlFor={`${id}-portion`}>
            <span className="field-label">This week</span>
            <select
              id={`${id}-portion`}
              className="field-input"
              value={values.portion}
              onChange={(e) => set("portion")(e.target.value)}
            >
              <option value="">The whole surah</option>
              {keepsOwn && (
                <option value={values.portion}>
                  {values.portion.includes("-")
                    ? `Verses ${values.portion.replace("-", " to ")}`
                    : `Verse ${values.portion}`}
                </option>
              )}
              {surahPassageList.map((p) => (
                <option
                  key={`${p.from}-${p.to}`}
                  value={portionValue({
                    verse: p.from,
                    verseEnd: p.to === p.from ? null : p.to,
                  })}
                >
                  {passageLine(p)}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="circle-actions">
        {main ? (
          <MainAction disabled={busy}>
            {busy ? "Saving…" : submitLabel}
          </MainAction>
        ) : (
          <button type="submit" className="link-btn" disabled={busy}>
            {busy ? "Saving…" : submitLabel}
          </button>
        )}
        {onCancel && main && (
          <Cartouche second onClick={onCancel}>
            Cancel
          </Cartouche>
        )}
        {onCancel && !main && (
          <button type="button" className="link-btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function ShareActions({
  circle,
  surahName,
  qrOpen,
  onToggleQr,
}: {
  circle: Circle;
  surahName: string;
  qrOpen: boolean;
  onToggleQr: () => void;
}) {
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const url = circleShareUrl(window.location.origin, circle.code);
  const message = isKhatmCircle(circle)
    ? khatmInviteMessage(circle.name, url)
    : circleShareMessage(circle, surahName, url);

  async function copy() {
    let note = "Copied";
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      note = "Couldn’t copy";
    }
    window.clearTimeout(timer.current);
    setCopyNote(note);
    timer.current = window.setTimeout(() => setCopyNote(null), COPIED_MS);
  }

  return (
    <div className="circle-share">
      <button
        type="button"
        className="circle-row"
        aria-live="polite"
        onClick={() => void copy()}
      >
        {copyNote ?? "Copy link"}
      </button>
      <a
        className="circle-row"
        href={whatsappUrl(message)}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp
        <ChevronIcon />
      </a>
      <button
        type="button"
        className="circle-row is-fold"
        aria-expanded={qrOpen}
        onClick={onToggleQr}
      >
        QR code
        <ChevronIcon />
      </button>
      {qrOpen && (
        <figure className="circle-qr-figure">
          <CircleQr url={url} label={`QR code to join ${circle.name}`} />
          <figcaption className="soft">
            Scan with a phone camera to join {circle.name}.
          </figcaption>
        </figure>
      )}
    </div>
  );
}

/** What a surah circle's card shows between its name and its share links. */
function SurahCircleBody({
  circle,
  surahs,
  passages,
  owned,
  joined,
  main,
  counts,
  countLine,
  busy,
  setBusy,
  setError,
  onSaved,
}: {
  circle: SurahCircle;
  surahs: SurahMap;
  passages: PassageMap;
  owned: boolean;
  joined: boolean;
  main: boolean;
  counts: CircleCounts;
  countLine: string | null;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  setError: (error: string | null) => void;
  onSaved: (circle: Circle) => void;
}) {
  const [finished, setFinished] = useState<number[]>([]);
  const surahName = nameOf(surahs, circle.surah);
  const surahPassageList = passages.get(circle.surah) ?? [];
  const ayahCount = surahs.get(circle.surah)?.ayahCount;
  const stops = ayahCount ? coveredPassages(surahPassageList, ayahCount) : [];
  const place = passagePlace(stops, circle);
  const passage = currentPassage(surahPassageList, circle);
  const next = owned ? nextPassage(surahPassageList, circle, ayahCount) : null;
  const verseKeys = portionVerseKeys(circle);
  const surahNames = useMemo(
    () => new Map([...surahs].map(([n, s]) => [n, s.name])),
    [surahs]
  );

  useEffect(() => {
    let active = true;
    void fetchCircleHistory(circle.code).then((history) => {
      if (active) {
        setFinished(finishedSurahs(history).filter((n) => n !== circle.surah));
      }
    });
    return () => {
      active = false;
    };
  }, [circle.code, circle.surah]);

  async function moveOn(p: Passage) {
    setBusy(true);
    setError(null);
    const result = await updateCircle(circle.code, {
      verse: p.from,
      verseEnd: p.to === p.from ? null : p.to,
    });
    setBusy(false);
    if (result.ok) {
      onSaved(result.value);
    } else {
      setError(result.error.message);
    }
  }

  return (
    <>
      <p className="circle-item-line">{circleSummary(circle, surahName)}</p>
      {passage && <p className="soft circle-theme">{passage.theme}</p>}
      {place !== null && (
        <CirclePassages current={place} total={stops.length} />
      )}
      {countLine && <p className="circle-count">{countLine}</p>}
      <CircleRead
        circle={circle}
        joined={joined}
        members={counts.members}
        reads={counts.reads}
        onReads={(reads) => counts.setReads(reads)}
      />
      {verseKeys.length > 0 && (
        <div className="circle-commentary">
          <TafsirDisclosure
            key={verseKeys.join(",")}
            verseKeys={verseKeys}
            surahNames={surahNames}
          />
        </div>
      )}
      {finished.length > 0 && (
        <p className="circle-count">
          Read together: {finished.map((n) => nameOf(surahs, n)).join(", ")}
        </p>
      )}

      {owned && surahFinished(circle, ayahCount) && (
        <p className="soft circle-next">{FINISHED_SURAH}</p>
      )}
      {next && (
        <div className="circle-next-row">
          {main ? (
            <MainAction disabled={busy} onClick={() => void moveOn(next)}>
              {busy ? "Moving…" : "Next week’s verses"}
            </MainAction>
          ) : (
            <button
              type="button"
              className="link-btn"
              disabled={busy}
              onClick={() => void moveOn(next)}
            >
              {busy ? "Moving…" : "Next week’s verses"}
            </button>
          )}
          <span className="soft circle-next">
            {passageLine({ ...next, theme: "" })}
          </span>
        </div>
      )}

      <details className="circle-discuss">
        <summary className="circle-row is-fold">
          Questions for when you meet
          <ChevronIcon />
        </summary>
        <ol>
          {DISCUSSION_QUESTIONS.map((q, i) => (
            <li key={q}>
              <StarMark n={i + 1} size={32} />
              <span>{q}</span>
            </li>
          ))}
        </ol>
        <Link to={circleStartPath(circle)} className="link-btn">
          Read and reflect on your own first
        </Link>
      </details>
    </>
  );
}

/** One circle, shown once whether you started it, joined it or both: what
 *  it's reading, who's in it, how to share it, and what you can change. */
function CircleCard({
  circle,
  surahs,
  passages,
  owned,
  joined,
  onHome,
  showOnHomeLabel,
  initialQr,
  main,
  onEditing,
  onSaved,
  onDeleted,
}: {
  circle: Circle;
  surahs: SurahMap;
  passages: PassageMap;
  owned: boolean;
  joined: boolean;
  onHome: boolean;
  showOnHomeLabel: boolean;
  initialQr: boolean;
  /** Whether it has the page's one pointed button. */
  main: boolean;
  onEditing: (code: string, editing: boolean) => void;
  onSaved: (circle: Circle) => void;
  onDeleted: (code: string) => void;
}) {
  const [mode, setMode] = useState<
    "view" | "edit" | "confirm-delete" | "confirm-leave"
  >("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(initialQr);
  const counts = useCircleCounts(circle.code, {
    withReads: !isKhatmCircle(circle),
  });
  const countLine = circleMembersLine(
    circle.name,
    counts.members,
    counts.reflected
  );
  const surahName = isKhatmCircle(circle) ? "" : nameOf(surahs, circle.surah);

  function edit(editing: boolean) {
    setMode(editing ? "edit" : "view");
    onEditing(circle.code, editing);
  }

  async function save(draft: CircleDraft): Promise<string | null> {
    const result = await updateCircle(circle.code, draft);
    if (!result.ok) {
      return result.error.message;
    }
    onSaved(result.value);
    edit(false);
    return null;
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const result = await deleteCircle(circle.code);
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    onDeleted(circle.code);
  }

  if (mode === "edit") {
    return (
      <li className="circle-item">
        <h3 className="circle-item-name">Edit {circle.name}</h3>
        <CircleForm
          initial={circle}
          surahs={surahs}
          passages={passages}
          submitLabel="Save changes"
          main={main}
          onSubmit={save}
          onCancel={() => edit(false)}
        />
      </li>
    );
  }

  return (
    <li className="circle-item">
      {onHome && showOnHomeLabel && <p className="eyebrow">On Home</p>}
      <h3 className="circle-item-name">{circle.name}</h3>
      {isKhatmCircle(circle) ? (
        <KhatmCircleBody
          circle={circle}
          joined={joined}
          countLine={countLine}
        />
      ) : (
        <SurahCircleBody
          circle={circle}
          surahs={surahs}
          passages={passages}
          owned={owned}
          joined={joined}
          main={main}
          counts={counts}
          countLine={countLine}
          busy={busy}
          setBusy={setBusy}
          setError={setError}
          onSaved={onSaved}
        />
      )}
      <ShareActions
        circle={circle}
        surahName={surahName}
        qrOpen={qrOpen}
        onToggleQr={() => setQrOpen((v) => !v)}
      />

      {mode === "confirm-leave" && (
        <div className="circle-ask">
          <p>Leave {circle.name}? You can join again with its link.</p>
          <div className="circle-actions">
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                leaveCircle(circle.code);
                setMode("view");
              }}
            >
              Leave
            </button>
            <button
              type="button"
              className="link-btn"
              onClick={() => setMode("view")}
            >
              Stay
            </button>
          </div>
        </div>
      )}
      {mode === "confirm-delete" ? (
        <div className="circle-ask">
          <p>Delete {circle.name}? Members keep their reflections.</p>
          <div className="circle-actions">
            <button
              type="button"
              className="link-btn is-danger"
              disabled={busy}
              onClick={() => void remove()}
            >
              {busy ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              className="link-btn"
              disabled={busy}
              onClick={() => setMode("view")}
            >
              Keep it
            </button>
          </div>
        </div>
      ) : mode === "confirm-leave" ? null : (
        <div className="circle-actions">
          {!onHome && (
            <button
              type="button"
              className="link-btn"
              onClick={() => setError(joinCircle(circle) ? null : FULL_NOTE)}
            >
              {joined ? "Show on Home" : "Join on this phone"}
            </button>
          )}
          {owned && (
            <button
              type="button"
              className="link-btn"
              onClick={() => edit(true)}
            >
              Edit
            </button>
          )}
          {joined && (
            <button
              type="button"
              className="link-btn"
              onClick={() => setMode("confirm-leave")}
            >
              Leave
            </button>
          )}
          {owned && (
            <button
              type="button"
              className="link-btn is-danger"
              onClick={() => setMode("confirm-delete")}
            >
              Delete
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

export default function Circles() {
  const { user, loading } = useAccount();
  const [surahs, setSurahs] = useState<SurahMap>(new Map());
  const [passages, setPassages] = useState<PassageMap>(new Map());
  const [joined, setJoined] = useState<Circle[]>(getJoinedCircles);
  const [owned, setOwned] = useState<Circle[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [closed] = useState<string[]>(getClosedCircleNames);
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [created, setCreated] = useState<string | null>(null);
  const [editing, setEditing] = useState<string[]>([]);
  const [khatmReady, setKhatmReady] = useState(false);

  useEffect(() => {
    document.title = "Circles | MindfulVerse";
  }, []);

  useEffect(() => {
    let active = true;
    loadSurahs()
      .then((list) => {
        if (active) {
          setSurahs(new Map(list.map((s) => [s.number, s])));
        }
      })
      .catch(() => {});
    loadThemes()
      .then((themes) => {
        if (!active) {
          return;
        }
        const bySurah: PassageMap = new Map();
        for (let n = 1; n <= 114; n += 1) {
          bySurah.set(n, surahPassages(themes, n));
        }
        setPassages(bySurah);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const off = onJoinedCircleChange(() => setJoined(getJoinedCircles()));
    void refreshJoinedCircles().then(setJoined);
    return off;
  }, []);

  // A closed circle is mentioned once: shown now, cleared for next time.
  useEffect(() => {
    if (closed.length > 0) {
      clearClosedCircleNames();
    }
  }, [closed]);

  // Offer a khatm circle only once the server has them.
  useEffect(() => {
    if (!user) {
      return;
    }
    let active = true;
    void khatmCirclesReady().then((ready) => {
      if (active) {
        setKhatmReady(ready);
      }
    });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setOwned(null);
      return;
    }
    let active = true;
    setLoadError(null);
    void listMyCircles().then((result) => {
      if (!active) {
        return;
      }
      if (result.ok) {
        setOwned(result.value);
      } else {
        setLoadError(result.error.message);
      }
    });
    return () => {
      active = false;
    };
  }, [user, loadAttempt]);

  const ownedCodes = new Set((owned ?? []).map((c) => c.code));
  const joinedCodes = joined.map((c) => c.code);
  // Each circle once: the ones on this device first (Home's first), then the
  // rest you started. A joined circle you own uses the owner's fresh copy.
  const byCode = new Map((owned ?? []).map((c) => [c.code, c]));
  const circles = [
    ...joined.map((c) => byCode.get(c.code) ?? c),
    ...(owned ?? []).filter((c) => !joinedCodes.includes(c.code)),
  ];
  // Signed in, the form opens by itself only once your circles have loaded
  // and there are none, so it never flashes up and away.
  const showForm =
    formOpen || (user !== null && owned !== null && circles.length === 0);

  // One pointed button at a time: an open form's, else the first circle that
  // can move on.
  const main = showForm
    ? null
    : (editing.at(-1) ??
      circles.find(
        (c) =>
          ownedCodes.has(c.code) &&
          !isKhatmCircle(c) &&
          nextPassage(
            passages.get(c.surah) ?? [],
            c,
            surahs.get(c.surah)?.ayahCount
          ) !== null
      )?.code);

  async function create(draft: CircleDraft): Promise<string | null> {
    if (circlesFull()) {
      return FULL_NOTE;
    }
    const result = await createCircle(draft);
    if (!result.ok) {
      return result.error.message;
    }
    setOwned((list) => [result.value, ...(list ?? [])]);
    setCreated(result.value.code);
    setFormOpen(false);
    setFormKey((k) => k + 1);
    return null;
  }

  function saved(next: Circle) {
    setOwned((list) =>
      (list ?? []).map((c) => (c.code === next.code ? next : c))
    );
  }

  function deleted(code: string) {
    setOwned((list) => (list ?? []).filter((c) => c.code !== code));
    if (created === code) {
      setCreated(null);
    }
  }

  let start: JSX.Element | null = null;
  if (loading) {
    start = null;
  } else if (!user) {
    start = (
      <section className="circles-start" aria-labelledby="circles-start">
        <h2 id="circles-start">Start a circle</h2>
        <p className="soft">Sign in to start one. Joining needs no account.</p>
        <Cartouche to="/account">Sign in</Cartouche>
      </section>
    );
  } else if (showForm) {
    start = (
      <section className="circles-start" aria-labelledby="circles-start">
        <h2 id="circles-start">Start a circle</h2>
        <CircleForm
          key={formKey}
          initial={null}
          surahs={surahs}
          passages={passages}
          submitLabel="Start circle"
          main
          khatmReady={khatmReady}
          onSubmit={create}
          onCancel={circles.length > 0 ? () => setFormOpen(false) : undefined}
        />
      </section>
    );
  } else if (owned === null && !loadError) {
    start = null;
  } else {
    start = (
      <div className="circles-add">
        <button
          type="button"
          className="link-btn"
          onClick={() => setFormOpen(true)}
        >
          Start a circle
        </button>
      </div>
    );
  }

  return (
    <div className="stack circles">
      <header>
        <h1>Circles</h1>
        <p className="soft circles-intro">{CIRCLES_INTRO}</p>
        {khatmReady && (
          <p className="soft circles-intro">{KHATM_CIRCLE_INTRO}</p>
        )}
        <p className="soft circles-privacy">
          {khatmReady || circles.some(isKhatmCircle)
            ? KHATM_PRIVACY_LINE
            : PRIVACY_LINE}
        </p>
      </header>
      {created && (
        <p className="circles-note" role="status">
          Your circle is ready. Share the link or the QR code below.
        </p>
      )}
      {closed.map((name) => (
        <p key={name} className="circles-note" role="status">
          {closedCircleNote(name)}
        </p>
      ))}
      {loadError && (
        <div className="stack">
          <p className="form-error" role="alert">
            {loadError}
          </p>
          <div>
            <button
              type="button"
              className="link-btn"
              onClick={() => setLoadAttempt((n) => n + 1)}
            >
              Try again
            </button>
          </div>
        </div>
      )}
      {circles.length > 0 && (
        <ul className="circle-list" aria-label="Your circles">
          {circles.map((c) => (
            <CircleCard
              key={c.code}
              circle={c}
              surahs={surahs}
              passages={passages}
              owned={ownedCodes.has(c.code)}
              joined={joinedCodes.includes(c.code)}
              onHome={joinedCodes[0] === c.code}
              showOnHomeLabel={circles.length > 1}
              initialQr={c.code === created}
              main={main === c.code}
              onEditing={(code, open) =>
                setEditing((list) => [
                  ...list.filter((x) => x !== code),
                  ...(open ? [code] : []),
                ])
              }
              onSaved={saved}
              onDeleted={deleted}
            />
          ))}
        </ul>
      )}
      {start}
    </div>
  );
}
