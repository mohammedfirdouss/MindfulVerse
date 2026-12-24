// A khatm circle (core/circleKhatm.ts): the whole Qur'an together this
// Ramadan, a juz a day for 30 days. The 30 juz as the Khatm page's stars, a
// tick for today's juz (any juz can be picked and ticked, so a missed day
// waits), and how many have read it: a number, never who. The tick shows only
// to a member, and only once the server has answered, so a server without
// khatm circles shows no tick at all. Phone: Circles/KhatmCircleBody.tsx.
import {
  finishedLine,
  FOLLOW_KHATM_LABEL,
  followKhatmPath,
  juzCountLine,
  juzReadPath,
  juzStarState,
  juzTickLabel,
  KHATM_CIRCLE_DAYS,
  KHATM_PLAN_LINE,
  KHATM_WAITS_LINE,
  khatmDay,
  khatmDayLine,
  khatmToday,
  lastNightLine,
  markCircleJuz,
  readJuzLabel,
  startDateLine,
  stepStart,
  todayJuz,
} from "@mindfulverse/core/circleKhatm";
import type { JuzCounts, StartRange } from "@mindfulverse/core/circleKhatm";
import type { KhatmCircle } from "@mindfulverse/core/circles";
import { HIJRI_NOTE, hijriDate } from "@mindfulverse/core/khatm";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { onConnectionOrTabBack } from "../lib/retryWhenBack";
import { useJuzCounts } from "../lib/useJuzCounts";
import KhatmStars from "./KhatmStars";
import { StarMark } from "./Star";

/** Today's date. Moves on at local midnight, and when a page left open
 *  overnight is seen again. */
export function useKhatmToday(): string {
  const [day, setDay] = useState(khatmToday);
  useEffect(() => onConnectionOrTabBack(() => setDay(khatmToday())), []);
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 1, 0);
    const timer = setTimeout(
      () => setDay(khatmToday()),
      midnight.getTime() - now.getTime()
    );
    return () => clearTimeout(timer);
  }, [day]);
  return day;
}

/** The start day in the circle form: 1 Ramadan, a day earlier or later. */
export function KhatmStartField({
  day,
  today,
  range,
  onChange,
}: {
  day: string;
  today: string;
  range: StartRange;
  onChange: (day: string) => void;
}) {
  const hijri = hijriDate(day);
  return (
    <div className="khatm-when circle-khatm-when">
      <div className="khatm-when-row">
        <div role="status">
          <p className="khatm-when-day">{startDateLine(day, today)}</p>
          {hijri && <p className="muted khatm-small">{hijri}</p>}
        </div>
        <div className="circle-khatm-steps">
          <button
            type="button"
            className="khatm-text-btn"
            aria-label="One day earlier"
            disabled={day <= range.earliest}
            onClick={() => onChange(stepStart(day, -1, range))}
          >
            Earlier
          </button>
          <button
            type="button"
            className="khatm-text-btn"
            aria-label="One day later"
            disabled={day >= range.latest}
            onClick={() => onChange(stepStart(day, 1, range))}
          >
            Later
          </button>
        </div>
      </div>
      <p className="soft khatm-small">{KHATM_PLAN_LINE}</p>
      {hijri && <p className="muted khatm-small">{HIJRI_NOTE}</p>}
    </div>
  );
}

function JuzTick({
  circle,
  juz,
  counts,
  onCounts,
}: {
  circle: KhatmCircle;
  juz: number;
  counts: JuzCounts;
  onCounts: (counts: JuzCounts) => void;
}) {
  // What the tick shows while the server is asked; the answer replaces it.
  const [pending, setPending] = useState<{ juz: number; on: boolean } | null>(
    null
  );
  const mine =
    pending?.juz === juz ? pending.on : counts.mine[juz - 1] === true;

  async function toggle() {
    if (pending !== null) {
      return;
    }
    const next = !mine;
    setPending({ juz, on: next });
    const answer = await markCircleJuz(circle, juz, next);
    setPending(null);
    if (answer) {
      onCounts(answer);
    }
  }

  return (
    <button
      type="button"
      className="circle-read-tick"
      aria-pressed={mine}
      onClick={() => void toggle()}
    >
      <StarMark n="" tone={mine ? "done" : "todo"} size={30} />
      <span>{juzTickLabel(juz)}</span>
    </button>
  );
}

/** What a khatm circle's card shows between its name and its share links. */
export function KhatmCircleBody({
  circle,
  joined,
  countLine,
}: {
  circle: KhatmCircle;
  joined: boolean;
  /** The members line, when there is one to show. */
  countLine: string | null;
}) {
  const today = useKhatmToday();
  const [counts, setCounts] = useJuzCounts(circle.code);
  const day = khatmDay(circle.startDay, today);
  const current = todayJuz(circle.startDay, today);
  // Until a star is tapped, today's juz is open, so the next step shows.
  const [chosen, setChosen] = useState<number | null | undefined>(undefined);
  const picked = chosen === undefined ? current : chosen;
  const dayLine = khatmDayLine(circle.startDay, today);
  const lastNight = lastNightLine(circle.startDay, today);
  const hijri = day < 1 ? hijriDate(circle.startDay) : null;
  const finished = finishedLine(counts);

  return (
    <>
      <p className="circle-item-line">{KHATM_PLAN_LINE}</p>
      <p className="soft circle-khatm-start">
        {startDateLine(circle.startDay, today)}
      </p>
      {hijri && <p className="muted khatm-small">{hijri}</p>}
      {dayLine && <p className="circle-khatm-day">{dayLine}</p>}
      {lastNight && <p className="soft circle-khatm-note">{lastNight}</p>}
      <KhatmStars
        length={KHATM_CIRCLE_DAYS}
        label={`The ${KHATM_CIRCLE_DAYS} juz`}
        word="Juz"
        stateOf={(n) => juzStarState(n, day, counts)}
        picked={picked}
        onPick={(n) => setChosen(picked === n ? null : n)}
      />
      {picked !== null && (
        <div
          className="khatm-picked circle-khatm-picked"
          role="group"
          aria-label={`Juz ${picked}`}
        >
          <h4 className="circle-khatm-juz">
            {picked === current ? `Today: juz ${picked}` : `Juz ${picked}`}
          </h4>
          {joined && counts && (
            <JuzTick
              circle={circle}
              juz={picked}
              counts={counts}
              onCounts={setCounts}
            />
          )}
          <p className="circle-count" aria-live="polite">
            {juzCountLine(counts, picked)}
          </p>
          <Link to={juzReadPath(picked)} className="link-btn">
            {readJuzLabel(picked)}
          </Link>
        </div>
      )}
      {finished && <p className="circle-count">{finished}</p>}
      {countLine && <p className="circle-count">{countLine}</p>}
      <p className="soft circle-khatm-note">{KHATM_WAITS_LINE}</p>
      <Link
        to={followKhatmPath(circle)}
        className="link-btn circle-khatm-follow"
      >
        {FOLLOW_KHATM_LABEL}
      </Link>
    </>
  );
}
