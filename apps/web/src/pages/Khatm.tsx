import { loadDivisions, loadSurahs } from "@mindfulverse/core/data";
import {
  endKhatm,
  validDay,
  formatStartNote,
  HIJRI_NOTE,
  hijriDate,
  getKhatm,
  isDone,
  isFinished,
  isManzilPlan,
  KHATM_DAYS,
  MANZIL_DAYS,
  manzilSurahs,
  markJuz,
  partName,
  partWord,
  planDay,
  planLength,
  shortDate,
  startKhatm,
  today,
  todayJuz,
} from "@mindfulverse/core/khatm";
import type { KhatmLength, KhatmPlan } from "@mindfulverse/core/khatm";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import BackBar from "../components/BackBar";
import Cartouche from "../components/Cartouche";
import KhatmStars from "../components/KhatmStars";
import { planHeading, starState, startLine } from "../components/khatmText";
import { openCell } from "../lib/khatmCell";
import { onConnectionOrTabBack } from "../lib/retryWhenBack";

import "./khatm.css";

/** "YYYY-MM-DD" moved by whole days. */
function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

type Choice = "today" | "tomorrow" | "other";
const CHOICES: [Choice, string][] = [
  ["today", "Today"],
  ["tomorrow", "Tomorrow"],
  ["other", "Another day"],
];

const LENGTHS: [KhatmLength, string, string][] = [
  [KHATM_DAYS, "30 days", "A juz a day"],
  [MANZIL_DAYS, "7 days", "A manzil a day"],
];

/** "Al-Fatihah to An-Nisa", the surahs manzil `n` covers. */
function manzilRange(n: number, names: Map<number, string>): string {
  const range = manzilSurahs(n);
  const name = (surah: number) => names.get(surah) ?? `Surah ${surah}`;
  return range ? `${name(range.first)} to ${name(range.last)}` : "";
}

const PAGE_NAME = "Khatm plan";

/** `spoken` when the page heading doesn't already say "Khatm plan". */
function TopRow({ spoken }: { spoken: boolean }) {
  return (
    <BackBar to="/read" title={PAGE_NAME} titleAlways titleSpoken={spoken}>
      The Qur’an
    </BackBar>
  );
}

/** Picks the length and the first day, and says when the last part would
 *  be. */
function KhatmStart({
  names,
  startAt,
  onStart,
}: {
  names: Map<number, string>;
  /** A khatm circle's start day, to follow it here. */
  startAt: string | null;
  onStart: (day: string, length: KhatmLength) => void;
}) {
  const [length, setLength] = useState<KhatmLength>(KHATM_DAYS);
  const [choice, setChoice] = useState<Choice>(() => {
    if (startAt === null || startAt === today()) {
      return "today";
    }
    return startAt === addDays(today(), 1) ? "tomorrow" : "other";
  });
  const [picked, setPicked] = useState(() => startAt ?? today());
  const [changing, setChanging] = useState(false);
  const word = length === MANZIL_DAYS ? "manzil" : "juz";
  const Word = length === MANZIL_DAYS ? "Manzil" : "Juz";
  const min = addDays(today(), 1 - length);
  const max = addDays(today(), 365);
  const other = picked < min ? min : picked > max ? max : picked;
  const day = {
    other,
    today: today(),
    tomorrow: addDays(today(), 1),
  }[choice];
  const isWeek = length === MANZIL_DAYS;
  const hijri = hijriDate(day);
  return (
    <div className="khatm-start">
      <fieldset className="khatm-tabs">
        <legend className="sr-only">How long</legend>
        <div>
          {LENGTHS.map(([value, text, note]) => (
            <label key={value}>
              <input
                type="radio"
                name="khatm-length"
                checked={length === value}
                onChange={() => setLength(value)}
              />
              <span>
                <b>{text}</b> {note}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <KhatmStars
        length={length}
        label={`The ${length} ${word}`}
        word={Word}
        stateOf={() => "todo"}
        rangeOf={isWeek ? (n) => manzilRange(n, names) : undefined}
      />
      <p className="soft khatm-intro">
        {`Each ${word} lights up when you finish it, here or in your own mushaf.`}
      </p>
      <div className="khatm-when">
        <div className="khatm-when-row">
          <div role="status">
            <p className="khatm-when-day">
              {startLine(day, addDays(today(), 1))}
            </p>
            {hijri && <p className="muted khatm-small">{hijri}</p>}
          </div>
          <button
            type="button"
            className="khatm-text-btn"
            aria-label={
              changing ? "Close the first day" : "Change the first day"
            }
            aria-expanded={changing}
            onClick={() => setChanging(!changing)}
          >
            {changing ? "Close" : "Change"}
          </button>
        </div>
        {changing && (
          <div className="khatm-change">
            <fieldset className="khatm-days">
              <legend className="sr-only">First day</legend>
              <div>
                {CHOICES.map(([value, text]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="khatm-start"
                      checked={choice === value}
                      onChange={() => setChoice(value)}
                    />
                    <span>{text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {choice === "other" && (
              <input
                type="date"
                aria-label="First day"
                className="field-input khatm-date"
                value={other}
                min={min}
                max={max}
                onChange={(e) => setPicked(e.target.value || today())}
              />
            )}
            <p className="soft khatm-small" role="status">
              {`${Word} 1 on ${shortDate(day)}, ${word} ${length} on ${shortDate(addDays(day, length - 1))}.`}
            </p>
          </div>
        )}
        {hijri && <p className="muted khatm-small">{HIJRI_NOTE}</p>}
      </div>
      <Cartouche onClick={() => onStart(day, length)}>
        Start a Khatm plan
      </Cartouche>
    </div>
  );
}

/** The Khatm plan: start one, see all its juz or manzil, mark any done or
 *  not, end it. */
export default function Khatm() {
  const [params] = useSearchParams();
  const startParam = params.get("start");
  const startAt = validDay(startParam) ? startParam : null;
  const [plan, setPlan] = useState<KhatmPlan | null>(getKhatm);
  // A plan started or marked on another device arrives with a sync.
  useEffect(
    () =>
      onSyncStatus((s) => {
        if (s === "synced") {
          setPlan(getKhatm());
        }
      }),
    []
  );
  // A page left open overnight moves on to the new day when it is seen again.
  const [day, setDay] = useState(today);
  useEffect(() => onConnectionOrTabBack(() => setDay(today())), []);
  // Until a cell is tapped, today's is open, so the next step shows.
  const [chosen, setPicked] = useState<number | null | undefined>(undefined);
  const [confirmEnd, setConfirmEnd] = useState(false);
  // How each juz begins, for the picked one (a help, never a blocker).
  const [openings, setOpenings] = useState<Map<number, string>>(new Map());
  // Surah names, for the surahs a picked manzil covers.
  const [names, setNames] = useState<Map<number, string>>(new Map());

  useEffect(() => {
    let active = true;
    loadDivisions()
      .then((d) => {
        if (active) {
          setOpenings(
            new Map(d.juz.flatMap((j) => (j.opening ? [[j.n, j.opening]] : [])))
          );
        }
      })
      .catch(() => {});
    loadSurahs()
      .then((list) => {
        if (active) {
          setNames(new Map(list.map((s) => [s.number, s.name])));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.title = "Khatm plan | MindfulVerse";
  }, []);

  if (!plan) {
    return (
      <div className="stack">
        <TopRow spoken />
        <h1 className="khatm-title">Read the whole Qur’an</h1>
        <KhatmStart
          names={names}
          startAt={startAt}
          onStart={(start, length) => setPlan(startKhatm(start, length))}
        />
      </div>
    );
  }

  const finished = isFinished(plan);
  const notStarted = planDay(plan, day) === 0 && !finished;
  const picked = openCell(chosen, finished ? null : todayJuz(plan, day));
  const length = planLength(plan);
  const word = partWord(plan);
  const manzil = isManzilPlan(plan);
  const heading = notStarted
    ? { line: formatStartNote(plan.startDay), title: PAGE_NAME }
    : planHeading(plan, day);
  const hijri = notStarted ? hijriDate(plan.startDay) : null;
  const range = picked === null ? null : manzilSurahs(picked);
  const opening = picked === null || manzil ? null : openings.get(picked);

  function toggle(n: number) {
    setPlan(markJuz(n, !isDone(plan as KhatmPlan, n)));
  }

  return (
    <div className="stack">
      <TopRow spoken={heading.title !== PAGE_NAME} />
      <header>
        <h1 className="khatm-title">{heading.title}</h1>
        <p className="soft khatm-intro" role="status">
          {heading.line}
        </p>
        {hijri && (
          <>
            <p className="soft khatm-intro">{hijri}</p>
            <p className="muted khatm-intro khatm-small">{HIJRI_NOTE}</p>
          </>
        )}
      </header>

      <KhatmStars
        length={length}
        label={`The ${length} ${word}`}
        word={manzil ? "Manzil" : "Juz"}
        stateOf={(n) => starState(plan, n, day)}
        rangeOf={manzil ? (n) => manzilRange(n, names) : undefined}
        picked={picked}
        onPick={(n) => setPicked(picked === n ? null : n)}
      />

      {picked !== null && (
        <div
          className="khatm-picked"
          role="group"
          aria-label={partName(plan, picked)}
        >
          <div className="khatm-picked-top">
            <div>
              <h2>
                {manzil
                  ? `${partName(plan, picked)}, ${manzilRange(picked, names)}`
                  : partName(plan, picked)}
              </h2>
              {opening && <p className="soft khatm-small">Opens with</p>}
            </div>
            {opening && (
              <p className="arabic khatm-opening-ar" lang="ar" dir="rtl">
                {opening}
              </p>
            )}
          </div>
          <div className="khatm-picked-actions">
            <Cartouche
              to={
                manzil && range ? `/read/${range.first}` : `/read/juz/${picked}`
              }
            >
              {`Read ${word} ${picked}`}
            </Cartouche>
            <Cartouche second onClick={() => toggle(picked)}>
              {isDone(plan, picked) ? "Mark as not done" : "Mark as done"}
            </Cartouche>
          </div>
        </div>
      )}

      <div className="khatm-end">
        {confirmEnd ? (
          <>
            <p className="soft">
              End this plan? You can start a new one any time.
            </p>
            <button
              type="button"
              className="khatm-text-btn is-end"
              onClick={() => {
                endKhatm();
                setPlan(null);
                setConfirmEnd(false);
                setPicked(undefined);
              }}
            >
              End plan
            </button>
            <button
              type="button"
              className="khatm-text-btn"
              onClick={() => setConfirmEnd(false)}
            >
              Keep it
            </button>
          </>
        ) : (
          <button
            type="button"
            className="khatm-text-btn"
            onClick={() => setConfirmEnd(true)}
          >
            End plan
          </button>
        )}
      </div>
    </div>
  );
}
