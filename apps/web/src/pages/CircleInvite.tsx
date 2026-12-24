import {
  juzReadPath,
  KHATM_CIRCLE_INTRO,
  KHATM_PLAN_LINE,
  KHATM_WAITS_LINE,
  khatmToday,
  readJuzLabel,
  startDateLine,
  todayJuz,
} from "@mindfulverse/core/circleKhatm";
import {
  circlesFull,
  fetchCircle,
  joinCircle,
  MAX_JOINED_CIRCLES,
  NOT_A_CIRCLE_LINK,
  isKhatmCircle,
  parseCircleLink,
} from "@mindfulverse/core/circles";
import type { CircleError, KhatmCircle } from "@mindfulverse/core/circles";
import { setCircleSurah } from "@mindfulverse/core/circleSurah";
import { HIJRI_NOTE, hijriDate } from "@mindfulverse/core/khatm";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Cartouche from "../components/Cartouche";
import { circleStartPath } from "./home-lead";

import "./circles.css";
import "./khatm.css";

// /circle/<code> joins a named circle on this device and opens its surah (at
// the focus verse, if set). The old /circle/<n> links only open that surah;
// they never take you out of a circle you're in.
export default function CircleInvite() {
  const { link } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState<CircleError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [khatm, setKhatm] = useState<KhatmCircle | null>(null);

  useEffect(() => {
    const parsed = parseCircleLink(link);
    if (!parsed) {
      setError({ kind: "not-found", message: NOT_A_CIRCLE_LINK });
      return;
    }
    if (parsed.kind === "surah") {
      const n = setCircleSurah(parsed.surah);
      navigate(n === null ? "/" : `/tadabbur/${n}`, { replace: true });
      return;
    }
    let active = true;
    setError(null);
    void fetchCircle(parsed.code).then((result) => {
      if (!active) {
        return;
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (circlesFull(result.value.code)) {
        setError({
          kind: "invalid",
          message: `You’re already in ${MAX_JOINED_CIRCLES} circles. Leave one on the Circles page, then open this link again.`,
        });
        return;
      }
      joinCircle(result.value);
      if (isKhatmCircle(result.value)) {
        // A khatm circle has no surah to open: say what it is first.
        setKhatm(result.value);
        return;
      }
      navigate(circleStartPath(result.value), { replace: true });
    });
    return () => {
      active = false;
    };
  }, [link, navigate, attempt]);

  useEffect(() => {
    document.title = "Circle | MindfulVerse";
  }, []);

  if (khatm && !error) {
    return <KhatmInvite circle={khatm} />;
  }

  if (!error) {
    return <p className="soft">Opening the circle…</p>;
  }

  return (
    <div className="stack">
      <h1>Circle</h1>
      <p className="soft" role="alert">
        {error.message}
      </p>
      <div className="circle-actions">
        {error.kind === "invalid" && (
          <Cartouche to="/circles">Go to Circles</Cartouche>
        )}
        {error.kind !== "not-found" && error.kind !== "invalid" && (
          <Cartouche onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Cartouche>
        )}
        <Cartouche second to="/">
          Go home
        </Cartouche>
      </div>
    </div>
  );
}

/** A khatm circle's link, once joined: its name, when it starts, by the
 *  Islamic date too, and the plan. */
function KhatmInvite({ circle }: { circle: KhatmCircle }) {
  const today = khatmToday();
  const hijri = hijriDate(circle.startDay);
  const juz = todayJuz(circle.startDay, today);
  return (
    <div className="stack circle-invite">
      <header>
        <p className="eyebrow">You’re in the circle</p>
        <h1>{circle.name}</h1>
        <p className="soft">{KHATM_CIRCLE_INTRO}</p>
      </header>
      <div>
        <p className="circle-khatm-day">
          {startDateLine(circle.startDay, today)}
        </p>
        {hijri && <p className="soft">{hijri}</p>}
        {hijri && <p className="muted khatm-small">{HIJRI_NOTE}</p>}
      </div>
      <div>
        <p>{KHATM_PLAN_LINE}</p>
        <p className="soft">{KHATM_WAITS_LINE}</p>
      </div>
      <div className="circle-actions">
        {juz === null ? (
          <Cartouche to="/circles">Go to your circle</Cartouche>
        ) : (
          <>
            <Cartouche to={juzReadPath(juz)}>{readJuzLabel(juz)}</Cartouche>
            <Cartouche second to="/circles">
              Your circle
            </Cartouche>
          </>
        )}
      </div>
    </div>
  );
}
