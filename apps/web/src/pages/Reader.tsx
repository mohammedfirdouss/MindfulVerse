import { loadDivisions, loadSurahs } from "@mindfulverse/core/data";
import { getKhatm, isManzilPlan, today } from "@mindfulverse/core/khatm";
import {
  continueReading,
  getLastRead,
  surahMarks,
} from "@mindfulverse/core/progress";
import {
  arabicSurahName,
  revelationPlace,
} from "@mindfulverse/core/surahNames";
import type { Division, SurahMeta } from "@mindfulverse/core/types";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ChevronIcon } from "../components/Adire";
import Cartouche from "../components/Cartouche";
import { starState } from "../components/khatmText";
import type { StarState } from "../components/khatmText";
import SearchIcon from "../components/SearchIcon";
import { StarMark } from "../components/Star";

import "./reader.css";

type Status = "loading" | "ready" | "error";

/** What a juz star's colour means, for screen readers. */
const JUZ_SPOKEN: Record<StarState, string> = {
  done: ", done",
  "done-today": ", done, today",
  late: ", still waiting",
  today: ", today",
  todo: "",
};

export default function Reader() {
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [query, setQuery] = useState("");
  const lastRead = useMemo(() => getLastRead(), []);
  const marks = useMemo(() => surahMarks(), []);
  const khatm = getKhatm();
  const juzPlan = khatm && !isManzilPlan(khatm) ? khatm : null;
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "juz" ? "juz" : "surah";
  const [juzList, setJuzList] = useState<Division[]>([]);
  const [hizbList, setHizbList] = useState<Division[]>([]);
  const [juzFailed, setJuzFailed] = useState(false);

  useEffect(() => {
    document.title = "Read | MindfulVerse";
  }, []);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    loadSurahs()
      .then((data) => {
        if (!active) {
          return;
        }
        setSurahs(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadDivisions()
      .then((d) => {
        if (!active) {
          return;
        }
        setJuzList(d.juz);
        setHizbList(d.hizb);
      })
      .catch(() => active && setJuzFailed(true));
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return surahs;
    }
    return surahs.filter(
      (s) => s.name.toLowerCase().includes(q) || String(s.number).includes(q)
    );
  }, [surahs, query]);

  return (
    <div className="stack">
      <header className="read-top">
        <div>
          <h1>The Qur&apos;an</h1>
          <p className="soft">Browse by surah or by juz.</p>
        </div>
        <Link
          to="/search"
          className="read-search-link"
          aria-label="Search the translation"
          title="Search the translation"
        >
          <SearchIcon />
        </Link>
      </header>

      {lastRead && (
        <Cartouche to={`/read/${lastRead.surah}?v=${lastRead.ayah}`}>
          {continueReading(
            lastRead,
            surahs.find((s) => s.number === lastRead.surah)?.name
          )}
        </Cartouche>
      )}

      <div className="read-links">
        <Link to="/khatm" className="read-link">
          {khatm ? "Your Khatm plan" : "Start a Khatm plan"}
          <ChevronIcon />
        </Link>
        <Link to="/topics" className="read-link">
          Find verses by topic
          <ChevronIcon />
        </Link>
      </div>

      <div className="read-tabs">
        <div className="read-tabs-group" role="group" aria-label="Browse by">
          {(["surah", "juz"] as const).map((t) => (
            <button
              type="button"
              key={t}
              className="read-tab"
              aria-pressed={tab === t}
              onClick={() =>
                setParams(t === "surah" ? {} : { tab: t }, { replace: true })
              }
            >
              {t === "surah" ? "Surah" : "Juz"}
            </button>
          ))}
        </div>
      </div>

      {tab === "surah" && status === "loading" && (
        <p className="muted">Loading surahs…</p>
      )}

      {tab === "surah" && status === "error" && (
        <p className="soft">
          Content is being prepared. Please check back soon.
        </p>
      )}

      {tab === "surah" && status === "ready" && (
        <>
          <div className="read-field">
            <SearchIcon size={20} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or number…"
              aria-label="Search surahs"
            />
          </div>

          {filtered.length === 0 ? (
            <p className="muted">No surahs match “{query}”.</p>
          ) : (
            <ul className="read-list wide-grid">
              {filtered.map((s) => {
                const place = revelationPlace(s.number);
                const arabic = arabicSurahName(s.number);
                const isLastRead = s.number === lastRead?.surah;
                const isFinished = marks.get(s.number) === "done";
                return (
                  <li key={s.number}>
                    <Link to={`/read/${s.number}`} className="read-row">
                      <StarMark
                        n={s.number}
                        tone={
                          isLastRead ? "today" : isFinished ? "done" : "todo"
                        }
                      />
                      <span className="read-row-text">
                        <span className="sr-only">Surah {s.number}, </span>
                        <span className="read-row-title">{s.name}</span>
                        <span className="read-row-meta">
                          {place ? `${place}, ` : ""}
                          {s.ayahCount} {s.ayahCount === 1 ? "verse" : "verses"}
                        </span>
                        <span className="sr-only">
                          {isLastRead && ", last read"}
                          {isFinished && ", finished in Tadabbur"}
                        </span>
                      </span>
                      {arabic && (
                        <span
                          className="read-row-arabic"
                          lang="ar"
                          dir="rtl"
                          aria-hidden="true"
                        >
                          {arabic}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {tab === "juz" && juzFailed && (
        <p className="soft">Juz browsing isn’t available right now.</p>
      )}

      {tab === "juz" && !juzFailed && juzList.length === 0 && (
        <p className="muted">Loading juz…</p>
      )}

      {tab === "juz" && !juzFailed && juzList.length > 0 && (
        <ul className="read-list wide-grid">
          {juzList.map((j) => {
            const [fs, fa] = j.first.split(":").map(Number);
            const [ls, la] = j.last.split(":").map(Number);
            const name = (s: number) =>
              surahs.find((x) => x.number === s)?.name ?? `Surah ${s}`;
            const hizbs = hizbList.filter(
              (h) => h.n === j.n * 2 - 1 || h.n === j.n * 2
            );
            const state = juzPlan ? starState(juzPlan, j.n, today()) : "todo";
            return (
              <li key={j.n} className="read-juz">
                <Link to={`/read/juz/${j.n}`} className="read-row">
                  <StarMark
                    n={j.n}
                    tone={state === "done-today" ? "done" : state}
                  />
                  <span className="read-row-text">
                    <span className="read-row-title">
                      Juz {j.n}
                      <span className="sr-only">{JUZ_SPOKEN[state]}</span>
                    </span>
                    <span className="read-row-meta">
                      <span>
                        {name(fs)} {fa}
                      </span>{" "}
                      –{" "}
                      <span>
                        {name(ls)} {la}
                      </span>
                    </span>
                  </span>
                  {j.opening && (
                    <span className="read-row-arabic" lang="ar" dir="rtl">
                      {j.opening}
                    </span>
                  )}
                </Link>
                <p className="read-hizbs">
                  {hizbs.map((h) => (
                    <Link
                      key={h.n}
                      className="read-word"
                      to={
                        h.first === j.first
                          ? `/read/juz/${j.n}`
                          : `/read/juz/${j.n}?v=${h.first}`
                      }
                    >
                      Hizb {h.n}
                    </Link>
                  ))}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
