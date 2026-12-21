import { loadThemes } from "@mindfulverse/core/data";
import type { Theme } from "@mindfulverse/core/types";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import BackBar from "../components/BackBar";
import FindField from "../components/FindField";

import "./topics.css";

const PAGE_SIZE = 120;

interface ThemeGroup {
  theme: string;
  ranges: Theme[];
}

type Status =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; groups: ThemeGroup[] };

const NO_GROUPS: ThemeGroup[] = [];

function groupByTheme(rows: Theme[]): ThemeGroup[] {
  // The source table contains duplicate rows — dedupe on surah + range.
  const byName = new Map<string, Theme[]>();
  const seen = new Set<string>();
  for (const row of rows) {
    const key = `${row.theme}|${row.surah}|${row.ayahFrom}|${row.ayahTo}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const existing = byName.get(row.theme);
    if (existing) {
      existing.push(row);
    } else {
      byName.set(row.theme, [row]);
    }
  }
  return Array.from(byName, ([theme, ranges]) => ({ ranges, theme }));
}

function rangeLabel(r: Theme): string {
  return r.ayahFrom === r.ayahTo
    ? `Surah ${r.surah}, verse ${r.ayahFrom}`
    : `Surah ${r.surah}, verses ${r.ayahFrom} to ${r.ayahTo}`;
}

export default function Topics() {
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  // The filter lives in the URL (?q=) so coming back from a verse restores it.
  const [params, setParams] = useSearchParams();
  const filter = params.get("q") ?? "";
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    document.title = "Verses by topic | MindfulVerse";
    let alive = true;
    loadThemes()
      .then((rows) => {
        if (alive) {
          setStatus({ groups: groupByTheme(rows), kind: "ready" });
        }
      })
      .catch(() => {
        if (alive) {
          setStatus({ kind: "error" });
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  const groups = status.kind === "ready" ? status.groups : NO_GROUPS;

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) {
      return groups;
    }
    return groups.filter((g) => g.theme.toLowerCase().includes(q));
  }, [groups, filter]);

  if (status.kind === "loading") {
    return (
      <div>
        <BackBar to="/read" title="Verses by topic">
          The Qur’an
        </BackBar>
        <p className="muted">Gathering the topics…</p>
      </div>
    );
  }

  if (status.kind === "error") {
    return (
      <div className="stack">
        <BackBar to="/read" title="Verses by topic">
          The Qur’an
        </BackBar>
        <div className="stack">
          <h2>We couldn’t reach the topics</h2>
          <p className="muted">Check your connection and try again.</p>
        </div>
      </div>
    );
  }

  const shown = filtered.slice(0, visible);
  const filtering = filter.trim().length > 0;
  const count = filtered.length.toLocaleString("en-US");

  return (
    <div className="stack">
      <BackBar to="/read" title="Verses by topic">
        The Qur’an
      </BackBar>
      <header>
        <h1>Verses by topic</h1>
        <p className="soft">Find the passages on a topic.</p>
        <p className="muted" style={{ margin: 0 }}>
          {filtering
            ? `${count} ${filtered.length === 1 ? "topic matches" : "topics match"} your filter`
            : `${count} topics`}
        </p>
      </header>

      <FindField
        label="Filter topics"
        value={filter}
        onChange={(q) => {
          setParams(q ? { q } : {}, { replace: true });
          setVisible(PAGE_SIZE);
        }}
        placeholder="Filter topics. E.g. patience, mercy"
      />

      {filtered.length === 0 ? (
        <p className="muted">
          Nothing here speaks to “{filter.trim()}”. Try a broader word, like
          patience or mercy.
        </p>
      ) : (
        <>
          <ul className="wide-grid topic-list">
            {shown.map((g) => (
              <li key={g.theme}>
                <h2>{g.theme}</h2>
                <p className="topic-verses">
                  {g.ranges.map((r) => (
                    <Link
                      key={r.id}
                      to={`/read/${r.surah}?v=${r.ayahFrom}`}
                      className="link-btn"
                    >
                      {rangeLabel(r)}
                    </Link>
                  ))}
                </p>
              </li>
            ))}
          </ul>

          {filtered.length > visible && (
            <button
              type="button"
              className="link-btn topic-more"
              onClick={() => setVisible((v) => v + PAGE_SIZE)}
            >
              Show more
            </button>
          )}
        </>
      )}
    </div>
  );
}
