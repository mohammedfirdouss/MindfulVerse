import {
  juzCountLine,
  juzReadPath,
  KHATM_PLAN_LINE,
  KHATM_WAITS_LINE,
  homeCircle,
  homeJoined,
  khatmDayLine,
  khatmLeadCircle,
  khatmRunning,
  lastNightLine,
  readJuzLabel,
  todayJuz,
} from "@mindfulverse/core/circleKhatm";
import { portionLabel } from "@mindfulverse/core/circlePortion";
import {
  getJoinedCircle,
  getJoinedCircles,
  isKhatmCircle,
  onJoinedCircleChange,
  refreshJoinedCircle,
} from "@mindfulverse/core/circles";
import type { Circle, KhatmCircle } from "@mindfulverse/core/circles";
import { getCircleSurah, STARTER_SURAHS } from "@mindfulverse/core/circleSurah";
import { todayVerseScale } from "@mindfulverse/core/dailyVerse";
import { loadAyahsByKeys, loadSurahs } from "@mindfulverse/core/data";
import { checkedInToday } from "@mindfulverse/core/journal";
import {
  continueReading,
  currentStreak,
  daysAway,
  getLastRead,
  putSurahAside,
  surahMarks,
  surahVerses,
  yourSurah,
} from "@mindfulverse/core/progress";
import { streakLine } from "@mindfulverse/core/streakLine";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import { TRANSLATION_SOURCE_URL } from "@mindfulverse/core/translation";
import type { Ayah, SurahMeta } from "@mindfulverse/core/types";
import {
  WORD_MEANINGS_BOOK,
  WORD_MEANINGS_BOOK_URL,
  WORD_MEANINGS_CREDIT,
} from "@mindfulverse/core/wordByWord";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { ChevronIcon } from "../components/Adire";
import Cartouche from "../components/Cartouche";
import CircleCount from "../components/CircleCount";
import FollowUpCard from "../components/FollowUpCard";
import KhatmCard from "../components/KhatmCard";
import { useKhatmToday } from "../components/KhatmCircle";
import { StarMark, StarPattern, surahTone } from "../components/Star";
import WeekRhythm from "../components/WeekRhythm";
import { onConnectionOrTabBack, retryWhenBack } from "../lib/retryWhenBack";
import { useJuzCounts } from "../lib/useJuzCounts";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";
import { useVerseOfTheDay } from "../lib/useVerseOfTheDay";
import {
  chooseLead,
  circleBeginAction,
  circleFocus,
  starterLabel,
  surahLabel,
  surahNote,
} from "./home-lead";

import "./home.css";

function greeting(hour: number): string {
  if (hour < 5) {
    return "Peace be upon you tonight";
  }
  if (hour < 12) {
    return "Peace be upon you this morning";
  }
  if (hour < 18) {
    return "Peace be upon you today";
  }
  return "Peace be upon you this evening";
}

// The surah journal leads; these are
// the places to go when there is more time, or a need.
interface Entry {
  to: string;
  title: string;
  desc: string;
}

const entries: Entry[] = [
  {
    desc: "Ponder the Qur’an, surah by surah.",
    title: "Tadabbur",
    to: "/sessions",
  },
  {
    desc: "The Qur’an, with translation and commentary.",
    title: "Read",
    to: "/read",
  },
  {
    desc: "Read a surah together with friends.",
    title: "Circles",
    to: "/circles",
  },
];

const LEAD_LINE = "Ponder it verse by verse, with Ibn Kathir.";

function whereYouAre(ayah: number, meta: SurahMeta | undefined): string {
  if (!meta) {
    return `You’ve pondered up to verse ${ayah}.`;
  }
  return `Verse ${ayah} of ${meta.ayahCount}`;
}

function SurahLead({
  surahs,
  joined,
  onNotNow,
}: {
  surahs: Map<number, SurahMeta>;
  joined: Circle | null;
  /** Puts the surah in progress aside. */
  onNotNow: (surah: number) => void;
}): JSX.Element {
  const current = yourSurah();
  const circle = getCircleSurah();
  const marks = surahMarks();
  const today = useKhatmToday();
  const khatm = khatmLeadCircle(getJoinedCircles(), today);
  const running = khatm !== null && khatmRunning(khatm, today);
  const yours = homeJoined(joined, getJoinedCircles(), today);
  const joinedSurah = yours && !isKhatmCircle(yours) ? yours : null;
  const lead = chooseLead({
    circleSurah: circle !== null,
    inProgress: current !== null,
    joinedCircle: joinedSurah !== null,
    khatmRunning: running,
    khatmSoon: khatm !== null && yours?.code === khatm.code,
  });
  if (lead === "khatm" && khatm) {
    return <KhatmLead circle={khatm} today={today} />;
  }
  if (lead === "continue" && current) {
    const meta = surahs.get(current.surah);
    const name = surahLabel(current.surah, meta);
    return (
      <section
        aria-label="Your surah"
        className="home-section home-lead fade-rise"
      >
        <p className="home-small">Your surah</p>
        <LeadSurah
          surah={current.surah}
          tone={surahTone(marks.get(current.surah))}
          name={name}
          line={whereYouAre(current.ayah, meta)}
        />
        <div className="home-actions">
          <Cartouche to={`/tadabbur/${current.surah}?v=${current.ayah}`}>
            Continue
          </Cartouche>
          <Cartouche
            second
            label={`Not now, take ${name} off Home`}
            onClick={() => onNotNow(current.surah)}
          >
            Not now
          </Cartouche>
        </div>
        <div className="home-words">
          <Link
            to={`/tadabbur/${current.surah}/journal`}
            className="link-btn home-word"
          >
            Your page on {name}
          </Link>
        </div>
      </section>
    );
  }
  if (lead === "circle" && joinedSurah) {
    const meta = surahs.get(joinedSurah.surah);
    const name = surahLabel(joinedSurah.surah, meta);
    const focus = circleFocus(joinedSurah, meta?.ayahCount);
    const begin = circleBeginAction(focus, name);
    const eyebrow = `${joinedSurah.name} is reading`;
    return (
      <section
        aria-label={eyebrow}
        className="home-section home-lead fade-rise"
      >
        <p className="home-small">{eyebrow}</p>
        <LeadSurah
          surah={joinedSurah.surah}
          tone={surahTone(marks.get(joinedSurah.surah))}
          name={name}
          line={
            focus.verse === null
              ? LEAD_LINE
              : `This week: ${portionLabel({ ...joinedSurah, verse: focus.verse })}`
          }
        />
        <Cartouche to={begin.to}>{begin.label}</Cartouche>
        <div className="home-words">
          <Link to="/sessions" className="link-btn home-word">
            Choose another surah
          </Link>
          <Link to="/circles" className="link-btn home-word">
            {getJoinedCircles().length > 1 ? "Your circles" : "Your circle"}
          </Link>
        </div>
      </section>
    );
  }
  if (lead === "circle-surah" && circle) {
    const name = surahLabel(circle.surah, surahs.get(circle.surah));
    return (
      <section
        aria-label="Your circle is reading"
        className="home-section home-lead fade-rise"
      >
        <p className="home-small">Your circle is reading</p>
        <LeadSurah
          surah={circle.surah}
          tone={surahTone(marks.get(circle.surah))}
          name={name}
          line={LEAD_LINE}
        />
        <Cartouche
          to={`/tadabbur/${circle.surah}`}
        >{`Begin ${name}`}</Cartouche>
        <div className="home-words">
          <Link to="/sessions" className="link-btn home-word">
            Choose another surah
          </Link>
        </div>
      </section>
    );
  }
  const verses = surahVerses();
  return (
    <section
      aria-label="Begin with a surah"
      className="home-section home-lead is-starters fade-rise"
    >
      <h2 className="home-lead-title">Begin with a surah</h2>
      <p className="soft home-line">{LEAD_LINE}</p>
      <ul aria-label="Short surahs" className="home-starters">
        {STARTER_SURAHS.map((n) => {
          const meta = surahs.get(n);
          const mark = marks.get(n);
          return (
            <li key={n}>
              <Link to={`/tadabbur/${n}`} className="home-starter">
                <StarMark n={n} tone={surahTone(mark)} />
                <span className="home-starter-name">
                  {starterLabel(n, meta)}
                </span>
                {meta && (
                  <span className="muted home-starter-note">
                    {surahNote(meta.ayahCount, mark, verses.get(n))}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link to="/sessions" className="link-btn home-word">
        Choose another surah
      </Link>
    </section>
  );
}

/** A khatm circle's day on Home: today's juz, linked to the juz reader, or
 *  when it starts. */
function KhatmLead({
  circle,
  today,
}: {
  circle: KhatmCircle;
  today: string;
}): JSX.Element {
  const juz = todayJuz(circle.startDay, today);
  const [counts] = useJuzCounts(circle.code);
  const eyebrow = `${circle.name} is reading the Qur’an`;
  const dayLine = khatmDayLine(circle.startDay, today) ?? "";
  const mine = juz !== null && counts?.mine[juz - 1] === true;
  const line =
    lastNightLine(circle.startDay, today) ??
    (juz === null
      ? KHATM_PLAN_LINE
      : (juzCountLine(counts, juz) ?? KHATM_WAITS_LINE));
  return (
    <section aria-label={eyebrow} className="home-section home-lead fade-rise">
      <p className="home-small">{eyebrow}</p>
      <div className="home-lead-surah">
        <StarMark n={juz ?? ""} tone={mine ? "done" : "today"} />
        <div>
          <h2 className="home-lead-title">{dayLine}</h2>
          <p className="soft home-line">{line}</p>
        </div>
      </div>
      {juz === null ? (
        <Cartouche to="/circles">Your circle</Cartouche>
      ) : (
        <>
          <Cartouche to={juzReadPath(juz)}>{readJuzLabel(juz)}</Cartouche>
          <div className="home-words">
            <Link to="/circles" className="link-btn home-word">
              {getJoinedCircles().length > 1 ? "Your circles" : "Your circle"}
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

/** The surah Home leads with: its star, name and where you are. */
function LeadSurah({
  surah,
  tone,
  name,
  line,
}: {
  surah: number;
  tone: ReturnType<typeof surahTone>;
  name: string;
  line: string;
}): JSX.Element {
  return (
    <div className="home-lead-surah">
      <StarMark n={surah} tone={tone} />
      <div>
        <h2 className="home-lead-title">{name}</h2>
        <p className="soft home-line">{line}</p>
      </div>
    </div>
  );
}

const STREAK_STARS = 7;

/** One star a day, up to a week. The last one lit is today. */
function StreakStars({ days }: { days: number }): JSX.Element {
  const lit = Math.min(days, STREAK_STARS);
  return (
    <span className="home-stars" aria-hidden="true">
      {Array.from({ length: STREAK_STARS }, (_, i) => i + 1).map((n) => (
        <StarMark
          key={n}
          n=""
          size={24}
          tone={n < lit ? "done" : n === lit ? "today" : "todo"}
        />
      ))}
    </span>
  );
}

const PATTERN_FADE = [0.25, 0.55, 1, 1];

export default function Home() {
  const verseKey = useVerseOfTheDay();
  const [loadedHero, setHero] = useState<{ ayah: Ayah; key: string } | null>(
    null
  );
  // Only today's verse shows as today's: yesterday's waits out of sight while
  // the new one loads.
  const hero = loadedHero?.key === verseKey ? loadedHero.ayah : null;
  const [surahs, setSurahs] = useState<Map<number, SurahMeta>>(new Map());
  const [mounted, setMounted] = useState(false);
  // Re-render when a sync lands, so the streak counts days from every device,
  // and after "Not now".
  const [, setReread] = useState(0);
  useEffect(
    () =>
      onSyncStatus((s) => {
        if (s === "synced") {
          setReread((n) => n + 1);
        }
      }),
    []
  );
  const leadRef = useRef<HTMLDivElement>(null);
  function notNow(surah: number): void {
    putSurahAside(surah);
    setReread((n) => n + 1);
    // The button goes with its card: hold focus on what takes its place.
    leadRef.current?.focus({ preventScroll: true });
  }
  const [joined, setJoined] = useState<Circle | null>(getJoinedCircle);
  const today = useKhatmToday();
  // The count line is about the circle the lead shows.
  const counted = homeCircle(joined, getJoinedCircles(), today);
  const reduced = usePrefersReducedMotion();
  const surahNames = useMemo(
    () => new Map([...surahs.values()].map((s) => [s.number, s.name])),
    [surahs]
  );

  useEffect(() => {
    document.title = "MindfulVerse: Quranic Contemplation";
  }, []);

  useEffect(() => {
    const off = onJoinedCircleChange(setJoined);
    const refresh = () => {
      void refreshJoinedCircle().then(setJoined);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };
    refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      off();
      document.removeEventListener("visibilitychange", onVisible);
    };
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
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    // Today's verse — from anywhere in the Qur'an, same as the check-in page.
    if (!verseKey) {
      return;
    }
    // Offline after midnight the new day's surah is often not cached yet, so
    // try again when the connection or the tab comes back.
    return retryWhenBack(
      () => loadAyahsByKeys([verseKey]),
      (a) => setHero(a[0] ? { ayah: a[0], key: verseKey } : null),
      onConnectionOrTabBack
    );
  }, [verseKey]);

  // Reveal the page straight away; only the verse waits for the account.
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const reveal = (delay: number): React.CSSProperties =>
    reduced
      ? { opacity: mounted ? 1 : 0, transition: "opacity .5s ease" }
      : {
          opacity: mounted ? 1 : 0,
          transform: mounted ? "none" : "translateY(10px)",
          transition:
            "opacity .6s var(--ease-out), transform .6s var(--ease-out)",
          transitionDelay: `${delay}ms`,
        };

  // oxlint-disable-next-line react/purity -- the greeting follows the clock on each render
  const hours = new Date().getHours();
  const streak = currentStreak();
  const returning = streakLine(streak, daysAway());
  const lastRead = getLastRead();
  const doneToday = checkedInToday();
  const surahName = hero ? (surahs.get(hero.surah)?.name ?? "") : "";
  const navEntries: Entry[] = lastRead
    ? entries.map((e) =>
        e.to === "/read"
          ? {
              ...e,
              desc: continueReading(lastRead, surahs.get(lastRead.surah)?.name),
              to: `/read/${lastRead.surah}?v=${lastRead.ayah}`,
            }
          : e
      )
    : entries;

  return (
    <div className="home">
      <header className="home-head" style={reveal(0)}>
        <div className="home-pattern">
          <StarPattern
            columns={4}
            rows={2}
            pitch={65}
            opacity={(column) => PATTERN_FADE[column] ?? 1}
          />
        </div>
        <p className="home-date">{todayLabel()}</p>
        <h1 className="home-greeting">{greeting(hours)}</h1>
        {returning && (
          <p className="home-returning">
            {streak >= 2 && <StreakStars days={streak} />}
            {returning}
          </p>
        )}
      </header>

      <div ref={leadRef} tabIndex={-1} className="home-lead-slot">
        <SurahLead surahs={surahs} joined={joined} onNotNow={notNow} />
      </div>

      {counted && (
        <CircleCount
          code={counted.code}
          name={counted.name}
          className="home-circle-count"
        />
      )}

      <section aria-label="Today’s verse" className="home-section home-verse">
        <div className="home-verse-head">
          <h2 className="home-title">Today’s verse</h2>
          {hero ? (
            <p className="muted home-verse-ref">
              {surahName ? `${surahName} ` : ""}
              {hero.surah}:{hero.ayah}
            </p>
          ) : null}
        </div>
        {hero ? (
          <>
            <p
              className="arabic"
              lang="ar"
              dir="rtl"
              style={{
                ["--verse-scale" as string]: todayVerseScale(hero.arabic),
              }}
            >
              {hero.arabic}
            </p>
            <p className="translation home-verse-translation">
              {hero.translation}
            </p>
          </>
        ) : (
          <p className="muted">Opening today’s verse…</p>
        )}

        <div className="home-today">
          {doneToday ? (
            <>
              <p className="soft" style={{ margin: 0 }}>
                Today’s reflection is saved.
              </p>
              <Link to="/checkin" className="link-btn home-word">
                Open today’s check-in
              </Link>
            </>
          ) : (
            <Link to="/checkin" className="link-btn home-word">
              Reflect on today’s verse
            </Link>
          )}
        </div>
      </section>

      <KhatmCard />

      <FollowUpCard surahNames={surahNames} />

      <WeekRhythm />

      <nav aria-label="Sections" className="home-entries" style={reveal(260)}>
        {navEntries.map((e) => (
          <Link key={e.to} to={e.to} className="home-entry">
            <span className="home-entry-text">
              <span className="home-entry-title">{e.title}</span>
              <span className="home-entry-desc">{e.desc}</span>
            </span>
            <span className="home-entry-chevron" aria-hidden="true">
              <ChevronIcon />
            </span>
          </Link>
        ))}
      </nav>

      <footer className="home-foot" style={reveal(320)}>
        {/* Required attribution — the translation is CC BY-NC-ND. */}
        <p className="muted home-attribution">
          English translation by{" "}
          <a
            href={TRANSLATION_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Talal Itani (ClearQuran)
          </a>
          .
        </p>
        {/* The authors' condition for using their word meanings. */}
        <p className="muted home-attribution">
          {WORD_MEANINGS_CREDIT}, from{" "}
          <a
            href={WORD_MEANINGS_BOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {WORD_MEANINGS_BOOK}
          </a>
          .
        </p>
        <p className="muted home-attribution">
          <span className="home-links">
            <Link to="/privacy">Privacy</Link>
            <Link to="/share">Share MindfulVerse</Link>
            <Link to="/developers">For developers</Link>
          </span>
        </p>
      </footer>
    </div>
  );
}

/** "Wednesday 7 October" in the browser's language. */
function todayLabel(): string {
  try {
    return new Date().toLocaleDateString(undefined, {
      day: "numeric",
      month: "long",
      weekday: "long",
    });
  } catch {
    return new Date().toDateString();
  }
}
