import { loadSessions, loadSurahs } from "@mindfulverse/core/data";
import {
  getAllSessionProgress,
  getLocalProgress,
  latestSurahTadabbur,
} from "@mindfulverse/core/progress";
import { sessionStatusText } from "@mindfulverse/core/sessionStatus";
import type { SurahMeta, TadabburSession } from "@mindfulverse/core/types";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Diamond } from "../components/Adire";

import "./tadabbur.css";

type SessionsStatus =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; sessions: TadabburSession[] };

const COLLAPSED_COUNT = 10;

/** The surah picker: search/filter + a compact hairline list of the 114. */
function SurahPicker({ surahs }: { surahs: SurahMeta[] }) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return surahs;
    }
    return surahs.filter(
      (s) => s.name.toLowerCase().includes(q) || String(s.number) === q
    );
  }, [query, surahs]);

  // Read once per visit, not once per row on every keystroke.
  const progressBySurah = useMemo(
    () => (surahs.length > 0 ? getLocalProgress().surahTadabbur : {}),
    [surahs]
  );

  const filtering = query.trim().length > 0;
  const visible =
    filtering || showAll ? filtered : filtered.slice(0, COLLAPSED_COUNT);
  const hiddenCount = filtered.length - visible.length;

  return (
    <div className="stack">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find a surah by name or number"
        aria-label="Find a surah by name or number"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--line)",
          borderRadius: "var(--radius)",
          color: "var(--ink)",
          font: "inherit",
          fontSize: ".95rem",
          padding: "10px 12px",
          width: "100%",
        }}
      />
      {visible.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          No surah matches that.
        </p>
      ) : (
        <ul
          className="wide-grid"
          style={{ listStyle: "none", margin: 0, padding: 0 }}
        >
          {visible.map((s) => {
            const progress = progressBySurah[String(s.number)];
            return (
              <li key={s.number}>
                <Link
                  to={`/tadabbur/${s.number}`}
                  style={{
                    alignItems: "center",
                    borderTop: "1px solid var(--line)",
                    color: "inherit",
                    display: "flex",
                    gap: 12,
                    padding: "10px 0",
                  }}
                >
                  <Diamond n={s.number} outline />
                  <span style={{ fontWeight: 500 }}>{s.name}</span>
                  <span className="muted" style={{ marginLeft: "auto" }}>
                    {s.ayahCount} verses
                    {progress ? `, at verse ${progress.ayah}` : ""}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {hiddenCount > 0 && (
        <div>
          <button
            type="button"
            className="btn ghost"
            onClick={() => setShowAll(true)}
          >
            Show all 114
          </button>
        </div>
      )}
    </div>
  );
}

interface ThemeRow {
  s: TadabburSession;
  completed: boolean;
  inProgress: boolean;
  step: number | null;
}

function ThemeItems({ rows }: { rows: ThemeRow[] }) {
  return (
    <ul className="theme-list">
      {rows.map(({ s, completed, inProgress, step }) => (
        <li key={s.id}>
          <Link to={`/sessions/${s.id}`} className="theme-row">
            <span className="theme-name">{s.theme}</span>
            <span className={`muted theme-status${inProgress ? " is-on" : ""}`}>
              {sessionStatusText(
                completed ? "done" : inProgress ? "progress" : "new",
                step,
                s.steps.length
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** How many themes show before the rest fold away. */
const THEMES_SHOWN = 4;

/** The themes you're in, topped up with new ones to four; the rest folded
 *  under "More themes", and finished ones under "Done". */
function ThemeList({ rows }: { rows: ThemeRow[] }) {
  const open = rows.filter((r) => !r.completed);
  const done = rows.filter((r) => r.completed);
  const shown = open.slice(0, THEMES_SHOWN);
  const more = open.slice(THEMES_SHOWN);
  return (
    <>
      {shown.length > 0 && <ThemeItems rows={shown} />}
      {more.length > 0 && (
        <details className="theme-done">
          <summary>{`More themes (${more.length})`}</summary>
          <ThemeItems rows={more} />
        </details>
      )}
      {done.length > 0 && (
        <details className="theme-done">
          <summary>{`Done (${done.length})`}</summary>
          <ThemeItems rows={done} />
        </details>
      )}
    </>
  );
}

export default function Sessions() {
  const [status, setStatus] = useState<SessionsStatus>({ kind: "loading" });
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const progress = useMemo(() => getAllSessionProgress(), []);
  const latest = useMemo(() => latestSurahTadabbur(), []);

  useEffect(() => {
    document.title = "Tadabbur | MindfulVerse";
  }, []);

  useEffect(() => {
    let alive = true;
    loadSessions()
      .then((sessions) => {
        if (alive) {
          setStatus({ kind: "ready", sessions });
        }
      })
      .catch(() => {
        if (alive) {
          setStatus({ kind: "error" });
        }
      });
    loadSurahs()
      .then((list) => {
        if (alive) {
          setSurahs(list);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const latestName =
    latest === null || latest === undefined
      ? null
      : (surahs.find((s) => s.number === latest.surah)?.name ??
        `Surah ${latest.surah}`);

  return (
    <div className="stack">
      <header>
        <h1>Tadabbur</h1>
        <p className="soft">A few verses at a time.</p>
      </header>

      <section className="stack">
        <h2 style={{ fontWeight: 500, margin: 0 }}>By surah</h2>
        <p className="soft" style={{ margin: 0 }}>
          Its background, then verse by verse.
        </p>

        {latest !== null && latest !== undefined && (
          <Link
            to={`/tadabbur/${latest.surah}?v=${latest.ayah}`}
            style={{ color: "inherit", display: "block" }}
          >
            <div className="card">
              <p className="eyebrow" style={{ margin: "0 0 4px" }}>
                Continue
              </p>
              <p style={{ fontWeight: 500, margin: 0 }}>
                {latestName}, verse {latest.ayah}
              </p>
            </div>
          </Link>
        )}

        {surahs.length > 0 ? (
          <SurahPicker surahs={surahs} />
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Gathering the surahs…
          </p>
        )}
      </section>

      <section className="stack">
        <h2 style={{ fontWeight: 500, margin: 0 }}>By theme</h2>
        <p className="soft" style={{ margin: 0 }}>
          A few verses on one theme.
        </p>

        {status.kind === "loading" && (
          <p className="muted" style={{ margin: 0 }}>
            Gathering the sessions…
          </p>
        )}

        {status.kind === "error" && (
          <div className="card stack">
            <h3 style={{ fontWeight: 500, margin: 0 }}>
              We couldn’t reach the sessions
            </h3>
            <p className="muted" style={{ margin: 0 }}>
              Check your connection and try again.
            </p>
          </div>
        )}

        {status.kind === "ready" &&
          (status.sessions.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No sessions yet.
            </p>
          ) : (
            <ThemeList
              rows={[...status.sessions]
                .map((s) => {
                  const p = progress[s.id];
                  const completed =
                    p?.completedAt !== null && p?.completedAt !== undefined;
                  const inProgress =
                    !completed && p !== null && p !== undefined && p.step >= 0;
                  return { completed, inProgress, s, step: p?.step ?? null };
                })
                .sort(
                  (a, b) =>
                    Number(b.inProgress) - Number(a.inProgress) ||
                    Number(a.completed) - Number(b.completed)
                )}
            />
          ))}
      </section>
    </div>
  );
}
