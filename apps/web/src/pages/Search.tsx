// Search: English translation search over the bundled search index.
// The ~1MB index is fetched when the box is first focused or a search runs
// (data.ts caches it in memory afterwards), never on mount.

import { loadSearchIndex, parseVerseKey } from "@mindfulverse/core/data";
import { alsoSearch } from "@mindfulverse/core/searchAliases";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { latestOnly } from "../lib/latestOnly";

import "./search.css";

const MAX_RESULTS = 50;
const SNIPPET_RADIUS = 90;
const WORDS_TO_TRY = [
  "mercy",
  "patience",
  "gratitude",
  "hope",
  "parents",
  "Musa",
];

interface Result {
  verseKey: string;
  surah: number;
  ayah: number;
  snippet: string;
  /** Offset of the first match within the snippet is implicit — the snippet
   *  is centred on it; highlighting re-finds every occurrence. */
}

interface SearchOutcome {
  term: string;
  /** The translation's words also searched ("Moses" for "Musa"). */
  also: string[];
  results: Result[];
  capped: boolean;
}

function escapeRegExp(s: string): string {
  return s.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

/** Curly and straight apostrophes match each other. Same-length replacement,
 *  so match offsets stay valid against the original text. */
function normApostrophes(s: string): string {
  return s.replaceAll(/[’‘]/gu, "'");
}

/** Trim a long translation to a window around the first match. */
function makeSnippet(
  text: string,
  matchIndex: number,
  matchLength: number
): string {
  if (text.length <= SNIPPET_RADIUS * 2 + matchLength) {
    return text;
  }
  let start = Math.max(0, matchIndex - SNIPPET_RADIUS);
  let end = Math.min(text.length, matchIndex + matchLength + SNIPPET_RADIUS);
  // Snap to word boundaries so the ellipses don't cut words in half.
  if (start > 0) {
    const sp = text.indexOf(" ", start);
    if (sp !== -1 && sp < matchIndex) {
      start = sp + 1;
    }
  }
  if (end < text.length) {
    const sp = text.lastIndexOf(" ", end);
    if (sp > matchIndex + matchLength) {
      end = sp;
    }
  }
  return (
    (start > 0 ? "…" : "") +
    text.slice(start, end) +
    (end < text.length ? "…" : "")
  );
}

/** The earliest match of any of the terms (already lowercased). */
function firstMatch(
  text: string,
  terms: readonly string[]
): { at: number; length: number } | null {
  let best: { at: number; length: number } | null = null;
  for (const t of terms) {
    const at = text.indexOf(t);
    if (at !== -1 && (best === null || at < best.at)) {
      best = { at, length: t.length };
    }
  }
  return best;
}

/** Case-insensitive substring search; exact whole-word matches rank first.
 *  An Arabic name also searches the translation's word for it. */
function runSearch(index: [string, string][], term: string): SearchOutcome {
  const q = normApostrophes(term).toLowerCase();
  const also = alsoSearch(term);
  const terms = [q, ...also.map((a) => a.toLowerCase())];
  const wordRe = new RegExp(
    `\\b(?:${terms.map(escapeRegExp).join("|")})\\b`,
    "iu"
  );
  const exact: Result[] = [];
  const partial: Result[] = [];
  let total = 0;

  for (const [verseKey, translation] of index) {
    const plain = normApostrophes(translation);
    const hit = firstMatch(plain.toLowerCase(), terms);
    if (hit === null) {
      continue;
    }
    total++;
    const bucket = wordRe.test(plain) ? exact : partial;
    if (exact.length >= MAX_RESULTS && bucket === partial) {
      continue;
    } // can't be shown
    const { surah, ayah } = parseVerseKey(verseKey);
    bucket.push({
      ayah,
      snippet: makeSnippet(translation, hit.at, hit.length),
      surah,
      verseKey,
    });
  }

  const results = [...exact, ...partial].slice(0, MAX_RESULTS);
  return { also, capped: total > MAX_RESULTS, results, term };
}

/** Wrap every occurrence of the term in <mark>, case-insensitively. */
function highlight(snippet: string, term: string): ReactNode[] {
  const pattern = [term, ...alsoSearch(term)]
    .map((t) => escapeRegExp(normApostrophes(t)).replaceAll("'", "['’‘]"))
    .join("|");
  const parts = snippet.split(new RegExp(`(${pattern})`, "giu"));
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark
        key={i}
        style={{
          background: "var(--indigo-wash)",
          borderRadius: 3,
          color: "inherit",
          fontWeight: 600,
          padding: "0 2px",
        }}
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export default function Search() {
  // The term lives in the URL (?q=) so coming back from a result restores it.
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(() => params.get("q") ?? "");
  const [loadingIndex, setLoadingIndex] = useState(false);
  const [outcome, setOutcome] = useState<SearchOutcome | null>(null);
  const [error, setError] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const [searchLatest] = useState(() =>
    latestOnly(async (term: string) => runSearch(await loadSearchIndex(), term))
  );

  useEffect(() => {
    document.title = "Search | MindfulVerse";
  }, []);

  // While the index loads, a newer term replaces the waiting one and runs
  // when the index arrives.
  async function search(term: string) {
    setError(false);
    setLoadingIndex(true);
    try {
      const result = await searchLatest(term);
      if (result.stale) {
        return;
      }
      setOutcome(result.value);
    } catch {
      setError(true);
    }
    setLoadingIndex(false);
  }

  function prefetch() {
    loadSearchIndex().catch(() => {});
  }

  // Re-run a search restored from the URL (the index is cached, so instant).
  useEffect(() => {
    const q = params.get("q")?.trim();
    if (q) {
      void search(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function find(term: string) {
    setInput(term);
    setParams({ q: term }, { replace: true });
    void search(term);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const term = input.trim();
    if (term) {
      find(term);
    }
  }

  return (
    <div className="stack">
      <header>
        <h1>Find a verse</h1>
      </header>

      <form
        onSubmit={handleSubmit}
        role="search"
        style={{ display: "flex", gap: 10 }}
      >
        <input
          ref={box}
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={prefetch}
          placeholder="e.g. mercy, patience"
          aria-label="Search the translation"
          className="field-input"
          style={{ flex: 1, minWidth: 0, width: "auto" }}
        />
        <button type="submit" className="btn">
          Search
        </button>
      </form>

      {!outcome && !loadingIndex && !error && (
        <section className="search-start" aria-labelledby="search-start">
          <h2 id="search-start">Words to try</h2>
          <div className="search-words">
            {WORDS_TO_TRY.map((word) => (
              <button
                key={word}
                type="button"
                className="search-word"
                onClick={() => {
                  find(word);
                  box.current?.focus({ preventScroll: true });
                }}
              >
                {word}
              </button>
            ))}
          </div>
          <Link to="/topics" className="search-topics">
            Find verses by topic
          </Link>
        </section>
      )}

      {loadingIndex && <p className="muted">Loading the search index…</p>}

      {error && !loadingIndex && (
        <p className="soft">
          Search needs a connection the first time. Check you’re online and try
          again.
        </p>
      )}

      {outcome &&
        !loadingIndex &&
        !error &&
        (outcome.results.length === 0 ? (
          <p className="soft">
            Nothing found for “{outcome.term}”. Try a simpler word.
          </p>
        ) : (
          <section aria-label="Search results">
            <p
              className="muted"
              aria-live="polite"
              aria-atomic="true"
              style={{ marginBottom: 6 }}
            >
              {outcome.capped
                ? `Showing first ${MAX_RESULTS}`
                : `${outcome.results.length} ${outcome.results.length === 1 ? "verse" : "verses"}`}
              {outcome.also.length > 0 &&
                `. Also searching for ${outcome.also.join(" and ")}`}
            </p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {outcome.results.map((r) => (
                <li
                  key={r.verseKey}
                  style={{ borderTop: "2px solid var(--indigo-wash)" }}
                >
                  <Link
                    to={`/read/${r.surah}?v=${r.ayah}`}
                    style={{
                      color: "inherit",
                      display: "block",
                      padding: "16px 4px",
                    }}
                  >
                    <span className="eyebrow">{r.verseKey}</span>
                    <p className="soft" style={{ margin: "4px 0 0" }}>
                      {highlight(r.snippet, outcome.term)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
