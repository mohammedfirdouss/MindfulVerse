import { loadDivisions } from "@mindfulverse/core/data";
import {
  doneCount,
  endKhatm,
  formatStartNote,
  getKhatm,
  isDone,
  isFinished,
  KHATM_DAYS,
  markJuz,
  planDay,
  shortDate,
  startKhatm,
  today,
  todayJuz,
} from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Diamond } from "../components/Adire";
import BackLink from "../components/BackLink";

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

/** Picks the first day, and says when the last juz would be. */
function KhatmStart({ onStart }: { onStart: (day: string) => void }) {
  const [choice, setChoice] = useState<Choice>("today");
  const [picked, setPicked] = useState(today);
  const min = addDays(today(), 1 - KHATM_DAYS);
  const max = addDays(today(), 365);
  const other = picked < min || picked > max ? today() : picked;
  const day = {
    other,
    today: today(),
    tomorrow: addDays(today(), 1),
  }[choice];
  return (
    <div className="khatm-start">
      <ol className="cloth khatm-preview" aria-hidden="true">
        {Array.from({ length: KHATM_DAYS }, (_, i) => (
          <li key={i}>
            <Diamond n={i + 1} />
          </li>
        ))}
      </ol>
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
            value={picked}
            min={min}
            max={max}
            onChange={(e) => setPicked(e.target.value || today())}
          />
        )}
      </fieldset>
      <p className="soft khatm-start-note" role="status">
        {`Juz 1 on ${shortDate(day)}, juz 30 on ${shortDate(addDays(day, KHATM_DAYS - 1))}.`}
      </p>
      <button type="button" className="btn" onClick={() => onStart(day)}>
        Start a Khatm plan
      </button>
    </div>
  );
}

/** The Khatm plan: start one, see all 30 juz, mark any done or not, end it. */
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
  const [picked, setPicked] = useState<number | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  // How each juz begins, for the picked one (a help, never a blocker).
  const [openings, setOpenings] = useState<Map<number, string>>(new Map());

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
            Read the whole Qur’an in 30 days, a juz a day. Tap Done when you’ve
            read it, here or from your own mushaf.
          </p>
        </header>
        <KhatmStart onStart={(day) => setPlan(startKhatm(day))} />
      </div>
    );
  }

  const day = today();
  const current = todayJuz(plan, day);
  const notStarted = planDay(plan, day) === 0;
  const finished = isFinished(plan);
  const todayCell = finished ? null : current;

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
                ? `${doneCount(plan)} of 30 juz read.`
                : `Day ${planDay(plan, day)} of 30. ${doneCount(plan)} juz read.`}
        </p>
      </header>

      <ol className="khatm-grid" aria-label="The 30 juz">
        {Array.from({ length: KHATM_DAYS }, (_, i) => i + 1).map((n) => {
          const done = isDone(plan, n);
          const label = `Juz ${n}${done ? ", done" : ""}${n === todayCell ? ", today" : ""}`;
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
          aria-label={`Juz ${picked}`}
        >
          <p className="khatm-line">{`Juz ${picked}`}</p>
          {openings.get(picked) && (
            <p className="khatm-opening">
              <span className="soft">Begins </span>
              <span className="arabic khatm-opening-ar" lang="ar" dir="rtl">
                {openings.get(picked)}
              </span>
            </p>
          )}
          <div className="khatm-actions">
            <Link to={`/read/juz/${picked}`} className="btn">
              {`Read juz ${picked}`}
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
                  setPicked(null);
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
