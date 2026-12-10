import {
  loadAyahsByKeys,
  loadSimilarVerses,
  loadSurahs,
} from "@mindfulverse/core/data";
import { verseReference } from "@mindfulverse/core/relatedVerses";
import {
  SIMILAR_CREDIT,
  SIMILAR_HEADING,
  SIMILAR_SHOWN,
  markShared,
  similarShowAll,
  similarTo,
} from "@mindfulverse/core/similar";
import type { SimilarMatch, WordRange } from "@mindfulverse/core/similar";
import type { Ayah } from "@mindfulverse/core/types";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type Status = "loading" | "failed" | "ready";

/** The Arabic as it is, with the shared words inside <mark>. */
function markedArabic(arabic: string, shared: WordRange[]): ReactNode[] {
  let offset = 0;
  return markShared(arabic, shared).map((part) => {
    const at = offset;
    offset += part.text.length;
    return part.shared ? <mark key={at}>{part.text}</mark> : part.text;
  });
}

function SimilarList({
  verseKey,
  onNavigate,
}: {
  verseKey: string;
  onNavigate: () => void;
}) {
  const [matches, setMatches] = useState<SimilarMatch[]>([]);
  const [ayahs, setAyahs] = useState<Map<string, Ayah>>(new Map());
  const [status, setStatus] = useState<Status>("loading");
  const [names, setNames] = useState<Map<number, string> | null>(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let live = true;
    const load = async () => {
      let found: SimilarMatch[] = [];
      try {
        found = similarTo(await loadSimilarVerses(), verseKey);
      } catch {
        // No list, no section: the rest of the Deeper look stands alone.
        return;
      }
      if (!live || found.length === 0) {
        return;
      }
      setMatches(found);
      setStatus("loading");
      // Only the verses on show, so a long list costs nothing until asked.
      const shown = all ? found : found.slice(0, SIMILAR_SHOWN);
      try {
        const loaded = await loadAyahsByKeys(shown.map((m) => m.verseKey));
        if (live) {
          setAyahs(new Map(loaded.map((a) => [a.verseKey, a])));
          setStatus("ready");
        }
      } catch {
        if (live) {
          setStatus("failed");
        }
      }
      try {
        const surahs = await loadSurahs();
        if (live) {
          setNames(new Map(surahs.map((s) => [s.number, s.name])));
        }
      } catch {
        /* the reference falls back to the bare verse key */
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, [verseKey, all]);

  if (matches.length === 0) {
    return null;
  }
  const shown = all ? matches : matches.slice(0, SIMILAR_SHOWN);
  return (
    <section className="related similar" aria-label={SIMILAR_HEADING}>
      <h3 className="deeper-heading">{SIMILAR_HEADING}</h3>
      <ul className="related-verses">
        {shown.map((m) => {
          const a = ayahs.get(m.verseKey);
          if (!a) {
            return null;
          }
          return (
            <li key={m.verseKey}>
              <p className="arabic" lang="ar" dir="rtl">
                {markedArabic(a.arabic, m.shared)}
              </p>
              <p className="translation">{a.translation}</p>
              <Link
                className="commentary-open"
                to={`/read/${a.surah}?v=${a.ayah}`}
                replace
                onClick={onNavigate}
              >
                {verseReference(a.verseKey, names)}
              </Link>
            </li>
          );
        })}
      </ul>
      {status === "loading" && <p className="muted">Opening…</p>}
      {status === "failed" && (
        <p className="muted">
          These verses aren’t available offline yet. Try again when you’re
          connected.
        </p>
      )}
      {status === "ready" && !all && matches.length > SIMILAR_SHOWN && (
        <button
          type="button"
          className="commentary-open"
          onClick={() => setAll(true)}
        >
          {similarShowAll(matches.length)}
        </button>
      )}
      <p className="muted brief-credit">{SIMILAR_CREDIT}</p>
    </section>
  );
}

/** Other verses worded almost the same as this one, with the shared words
 *  marked. Renders nothing when there are none, or the list can't be read. */
export default function SimilarWording({
  ayah,
  onNavigate,
}: {
  ayah: Ayah;
  /** Called when a verse link is followed, so the sheet can close. */
  onNavigate: () => void;
}) {
  // Keyed so a new verse starts afresh, folded back to the first few.
  return (
    <SimilarList
      key={ayah.verseKey}
      verseKey={ayah.verseKey}
      onNavigate={onNavigate}
    />
  );
}
