import { loadDivisions, loadSurahs } from "@mindfulverse/core/data";
import {
  doneCount,
  endKhatm,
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
import { Link } from "react-router-dom";

import { Diamond } from "../components/Adire";
import BackLink from "../components/BackLink";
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

const LENGTHS: [KhatmLength, string][] = [
  [KHATM_DAYS, "30 days"],
  [MANZIL_DAYS, "7 days"],
];

/** The Islamic date of `day`, with the one note that it may differ by a
 *  day. Left out where the browser can't tell. */
function HijriLines({ day, live = false }: { day: string; live?: boolean }) {
  const hijri = hijriDate(day);
  return hijri ? (
    <div className="khatm-hijri">
      <p className="soft" role={live ? "status" : undefined}>
        {hijri}
      </p>
      <p className="muted">{HIJRI_NOTE}</p>
    </div>
  ) : null;
}

/** Picks the length and the first day, and says when the last part would
 *  be. */
function KhatmStart({
  onStart,
}: {
  onStart: (day: string, length: KhatmLength) => void;
}) {
  const [length, setLength] = useState<KhatmLength>(KHATM_DAYS);
  const [choice, setChoice] = useState<Choice>("today");
  const [picked, setPicked] = useState(today);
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
  return (
    <div className="khatm-start">
      <ol
        className={`cloth khatm-preview${length === MANZIL_DAYS ? " is-week" : ""}`}
        aria-hidden="true"
      >
        {Array.from({ length }, (_, i) => (
          <li key={i}>
            <Diamond n={i + 1} />
          </li>
        ))}
      </ol>
      <fieldset className="khatm-when">
        <legend>How long</legend>
        <div className="segments">
          {LENGTHS.map(([value, text]) => (
            <label key={value}>
              <input
                type="radio"
                name="khatm-length"
                checked={length === value}
                onChange={() => setLength(value)}
              />
              <span>{text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="khatm-when">
        <legend>First day</legend>
        <div className="segments">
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
      </fieldset>
      <p className="soft khatm-start-note" role="status">
        {`${Word} 1 on ${shortDate(day)}, ${word} ${length} on ${shortDate(addDays(day, length - 1))}.`}
      </p>
      <HijriLines day={day} live />
      <button
        type="button"
        className="btn"
        onClick={() => onStart(day, length)}
      >
        Start a Khatm plan
      </button>
    </div>
  );
}

/** The Khatm plan: start one, see all its juz or manzil, mark any done or
 *  not, end it. */
export default function Khatm() {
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
        <BackLink to="/read">The Qur’an</BackLink>
        <header>
          <h1>Khatm plan</h1>
          <p className="soft khatm-intro">
            Read the whole Qur’an in 30 days, a juz a day, or in 7 days, a
            manzil a day. Tap Done when you’ve read it, here or from your own
            mushaf.
          </p>
        </header>
        <KhatmStart
          onStart={(start, length) => setPlan(startKhatm(start, length))}
        />
      </div>
    );
  }

  const current = todayJuz(plan, day);
  const notStarted = planDay(plan, day) === 0;
  const finished = isFinished(plan);
  const todayCell = finished ? null : current;
  const picked = openCell(chosen, todayCell);
  const length = planLength(plan);
  const word = partWord(plan);
  const manzil = isManzilPlan(plan);
  const surahName = (n: number) => names.get(n) ?? `Surah ${n}`;
  const range = picked === null ? null : manzilSurahs(picked);

  function toggle(n: number) {
    setPlan(markJuz(n, !isDone(plan as KhatmPlan, n)));
  }

  return (
    <div className="stack">
      <BackLink to="/read">The Qur’an</BackLink>
      <header>
        <h1>Khatm plan</h1>
        <p className="soft khatm-intro">
          {finished
            ? "You’ve completed the Qur’an. May Allah accept it."
            : notStarted
              ? formatStartNote(plan.startDay)
              : current === null
                ? `${doneCount(plan)} of ${length} ${word} read.`
                : `Day ${planDay(plan, day)} of ${length}. ${doneCount(plan)} ${word} read.`}
        </p>
        {notStarted && !finished && <HijriLines day={plan.startDay} />}
      </header>

      <ol
        className={`khatm-grid${manzil ? " is-week" : ""}`}
        aria-label={`The ${length} ${word}`}
      >
        {Array.from({ length }, (_, i) => i + 1).map((n) => {
          const done = isDone(plan, n);
          const label = `${partName(plan, n)}${done ? ", done" : ""}${n === todayCell ? ", today" : ""}`;
          return (
            <li key={n}>
              <button
                type="button"
                className={`khatm-cell${done ? " is-done" : ""}${n === todayCell ? " is-today" : ""}`}
                aria-label={label}
                aria-expanded={picked === n}
                onClick={() => setPicked(picked === n ? null : n)}
              >
                <span className="khatm-num">{n}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {picked !== null && (
        <div
          className="card khatm-picked"
          role="group"
          aria-label={partName(plan, picked)}
        >
          <p className="khatm-line">{partName(plan, picked)}</p>
          {manzil && range && (
            <p className="soft khatm-range">
              {`${surahName(range.first)} to ${surahName(range.last)}`}
            </p>
          )}
          {!manzil && openings.get(picked) && (
            <p className="khatm-opening">
              <span className="soft">Begins </span>
              <span className="arabic khatm-opening-ar" lang="ar" dir="rtl">
                {openings.get(picked)}
              </span>
            </p>
          )}
          <div className="khatm-actions">
            <Link
              to={
                manzil && range ? `/read/${range.first}` : `/read/juz/${picked}`
              }
              className="btn"
            >
              {`Read ${word} ${picked}`}
            </Link>
            <button
              type="button"
              className="btn secondary"
              onClick={() => toggle(picked)}
            >
              {isDone(plan, picked) ? "Not done" : "Done"}
            </button>
          </div>
        </div>
      )}

      <div className="khatm-end">
        {confirmEnd ? (
          <>
            <p className="soft" style={{ margin: 0 }}>
              End this plan? You can start a new one any time.
            </p>
            <div className="khatm-actions">
              <button
                type="button"
                className="btn secondary"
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
                className="btn ghost"
                onClick={() => setConfirmEnd(false)}
              >
                Keep it
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="commentary-open"
            onClick={() => setConfirmEnd(true)}
          >
            End plan
          </button>
        )}
      </div>
    </div>
  );
}
