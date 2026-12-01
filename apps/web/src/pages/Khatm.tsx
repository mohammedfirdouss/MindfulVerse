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

import BackLink from "../components/BackLink";

import "./khatm.css";

/** "YYYY-MM-DD" moved by whole days. */
function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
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
  const [startDay, setStartDay] = useState(today);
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
          <p className="soft">
            Read the whole Qur’an in 30 days, a juz a day. Tap Done when you’ve
            read it, here or from your own mushaf.
          </p>
        </header>
        <div className="card stack khatm-start">
          <label htmlFor="khatm-start" className="khatm-start-label">
            First day
          </label>
          <input
            id="khatm-start"
            type="date"
            className="khatm-date"
            value={startDay}
            min={addDays(today(), -29)}
            max={addDays(today(), 365)}
            onChange={(e) => setStartDay(e.target.value || today())}
            aria-describedby="khatm-start-note"
          />
          <p id="khatm-start-note" className="soft khatm-start-note">
            {startDay === today()
              ? "Starts today."
              : `Starts ${shortDate(startDay)}.`}
          </p>
          <div>
            <button
              type="button"
              className="btn"
              onClick={() =>
                setPlan(
                  startKhatm(
                    startDay < addDays(today(), -29) ||
                      startDay > addDays(today(), 365)
                      ? today()
                      : startDay
                  )
                )
              }
            >
              Start a Khatm plan
            </button>
          </div>
        </div>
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
        <p className="soft">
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
