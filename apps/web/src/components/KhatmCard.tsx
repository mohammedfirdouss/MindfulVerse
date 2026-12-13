import {
  formatStartNote,
  hijriDate,
  getKhatm,
  isFinished,
  isManzilPlan,
  manzilSurahs,
  markJuz,
  partName,
  partWord,
  planDay,
  planLength,
  today,
  todayJuz,
  waitingJuz,
} from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import "../pages/khatm.css";

/** The Khatm plan on Home: today's juz or manzil, anything still waiting, and Done.
 *  Shows nothing until a plan is started. */
export default function KhatmCard() {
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
  if (!plan) {
    return null;
  }
  const day = today();
  const length = planLength(plan);
  const word = partWord(plan);

  function done(n: number) {
    setPlan(markJuz(n, true));
  }

  let body;
  if (isFinished(plan)) {
    body = (
      <p className="khatm-line">
        You’ve completed the Qur’an. May Allah accept it.
      </p>
    );
  } else if (planDay(plan, day) === 0) {
    const hijri = hijriDate(plan.startDay);
    body = (
      <p className="khatm-line">
        {formatStartNote(plan.startDay)}
        {hijri && (
          <>
            <br />
            {hijri}
          </>
        )}
      </p>
    );
  } else {
    const n = todayJuz(plan, day);
    const waiting = waitingJuz(plan, day);
    body = (
      <>
        {n === null ? (
          <p className="khatm-line">
            {`Your ${length} days are over. Read the rest at your own pace.`}
          </p>
        ) : plan.juz[String(n)]?.done === true ? (
          <p className="khatm-line">{`Day ${planDay(plan, day)} of ${length}. Today’s ${word} is done.`}</p>
        ) : (
          <>
            <p className="khatm-line">{`Day ${planDay(plan, day)} of ${length}. Today: ${word} ${n}`}</p>
            <JuzActions plan={plan} n={n} done={false} onDone={done} />
          </>
        )}
        {waiting.length > 0 && (
          <div className="khatm-waiting">
            <p className="soft khatm-waiting-head">Also waiting</p>
            <ul>
              {waiting.slice(0, 3).map((w) => (
                <li key={w}>
                  <span>{partName(plan, w)}</span>
                  <JuzActions
                    plan={plan}
                    n={w}
                    done={false}
                    onDone={done}
                    compact
                  />
                </li>
              ))}
            </ul>
            {waiting.length > 3 && (
              <p className="muted khatm-more">{`and ${waiting.length - 3} more`}</p>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <section className="card khatm-card" aria-labelledby="khatm-card-h">
      <div className="khatm-card-top">
        <h2 id="khatm-card-h" className="khatm-card-title">
          Khatm plan
        </h2>
        <Link to="/khatm" className="khatm-open">
          {`See all ${length}`}
        </Link>
      </div>
      {body}
    </section>
  );
}

/** Where to read part `n`: a juz, or a manzil's first surah. */
function readPath(plan: KhatmPlan, n: number): string {
  const range = manzilSurahs(n);
  return isManzilPlan(plan) && range
    ? `/read/${range.first}`
    : `/read/juz/${n}`;
}

function JuzActions({
  plan,
  n,
  done,
  onDone,
  compact = false,
}: {
  plan: KhatmPlan;
  n: number;
  done: boolean;
  onDone: (n: number) => void;
  compact?: boolean;
}) {
  return (
    <div className={`khatm-actions${compact ? " is-compact" : ""}`}>
      <Link to={readPath(plan, n)} className={compact ? "khatm-read" : "btn"}>
        {compact ? "Read" : `Read ${partWord(plan)} ${n}`}
      </Link>
      {done ? (
        <span className="soft khatm-done-note">Done ✓</span>
      ) : (
        <button
          type="button"
          className={compact ? "khatm-read" : "btn secondary"}
          aria-label={`Mark ${partWord(plan)} ${n} as done`}
          onClick={() => onDone(n)}
        >
          Done
        </button>
      )}
    </div>
  );
}
