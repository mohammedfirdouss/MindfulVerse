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

import { starState } from "./khatmText";
import type { StarState } from "./khatmText";
import { StarMark } from "./Star";

import "./khatm-card.css";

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
      <p className="kc-line">
        You’ve completed the Qur’an. May Allah accept it.
      </p>
    );
  } else if (planDay(plan, day) === 0) {
    const hijri = hijriDate(plan.startDay);
    body = (
      <p className="kc-line">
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
    const stars = <RecentStars plan={plan} day={day} />;
    const n = todayJuz(plan, day);
    const waiting = waitingJuz(plan, day);
    body = (
      <>
        {n === null ? (
          <>
            <p className="kc-line">
              {`Your ${length} days are over. Read the rest at your own pace.`}
            </p>
            {stars}
          </>
        ) : plan.juz[String(n)]?.done === true ? (
          <>
            <p className="kc-line">{`Day ${planDay(plan, day)} of ${length}. Today’s ${word} is done.`}</p>
            {stars}
          </>
        ) : (
          <>
            <p className="kc-line">{`Day ${planDay(plan, day)} of ${length}. Today: ${word} ${n}`}</p>
            {stars}
            <JuzActions plan={plan} n={n} onDone={done} />
          </>
        )}
        {waiting.length > 0 && (
          <div className="kc-waiting">
            <p className="soft kc-waiting-head">Also waiting</p>
            <ul>
              {waiting.slice(0, 3).map((w) => (
                <li key={w}>
                  <span>{partName(plan, w)}</span>
                  <JuzActions plan={plan} n={w} onDone={done} compact />
                </li>
              ))}
            </ul>
            {waiting.length > 3 && (
              <p className="muted kc-more">{`and ${waiting.length - 3} more`}</p>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <section className="home-section kc" aria-labelledby="khatm-card-h">
      <div className="kc-top">
        <h2 id="khatm-card-h" className="home-title">
          Khatm plan
        </h2>
        <Link to="/khatm" className="link-btn home-word">
          {`See all ${length}`}
        </Link>
      </div>
      {body}
    </section>
  );
}

const SHOWN = 7;
const TONE = {
  done: "done",
  "done-today": "done",
  late: "late",
  today: "today",
  todo: "todo",
} as const satisfies Record<StarState, string>;
const SPOKEN: Record<StarState, string> = {
  done: ", done",
  "done-today": ", done, today",
  late: ", still waiting",
  today: ", today",
  todo: "",
};

/** Up to seven stars, ending at today's part (or the plan's last). */
function RecentStars({ plan, day }: { plan: KhatmPlan; day: string }) {
  const last = Math.min(planDay(plan, day), planLength(plan));
  const first = Math.max(1, last - SHOWN + 1);
  return (
    <ol className="kc-stars">
      {Array.from({ length: last - first + 1 }, (_, i) => first + i).map(
        (n) => {
          const state = starState(plan, n, day);
          return (
            <li key={n}>
              <StarMark n={n} tone={TONE[state]} size={40} />
              <span className="sr-only">
                {partName(plan, n)}
                {SPOKEN[state]}
              </span>
            </li>
          );
        }
      )}
    </ol>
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
  onDone,
  compact = false,
}: {
  plan: KhatmPlan;
  n: number;
  onDone: (n: number) => void;
  compact?: boolean;
}) {
  return (
    <div className={`kc-actions${compact ? " is-compact" : ""}`}>
      <Link to={readPath(plan, n)} className="link-btn home-word">
        {compact ? "Read" : `Read ${partWord(plan)} ${n}`}
      </Link>
      <button
        type="button"
        className="link-btn home-word"
        aria-label={`Mark ${partWord(plan)} ${n} as done`}
        onClick={() => onDone(n)}
      >
        {compact ? "Done" : "Mark as done"}
      </button>
    </div>
  );
}
