import {
  coveredPassages,
  surahPassages,
} from "@mindfulverse/core/circlePortion";
import type { Passage } from "@mindfulverse/core/circlePortion";
import { PASSAGE_CREDIT } from "@mindfulverse/core/surahInBrief";
import { passageRange } from "@mindfulverse/core/surahReflection";
import type { SurahMeta, Theme } from "@mindfulverse/core/types";
import { useEffect, useMemo, useRef, useState } from "react";

import Sheet from "./Sheet";

export type ContentsTarget =
  | { kind: "intro"; surah: number }
  | { kind: "verse"; surah: number; verse: number };

/** Lowercase, no diacritics or punctuation: "Al-Fatiha" matches "fatiha". */
function fold(s: string): string {
  return s
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .replaceAll(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();
}

/** Every passage of a surah, untitled stretches included; one whole-surah
 *  section when the source gives it no passages. */
function sectionsFor(themes: Theme[], surah: SurahMeta): Passage[] {
  const own = surahPassages(themes, surah.number);
  return own.length > 0
    ? coveredPassages(own, surah.ayahCount)
    : [{ from: 1, theme: "", to: surah.ayahCount }];
}

/** Surahs on the left, the chosen surah's sections on the right: its
 *  introduction, then its titled passages. Choosing a section goes there. */
export default function ContentsSheet({
  surahs,
  themes,
  current,
  onGo,
  onClose,
}: {
  surahs: SurahMeta[];
  themes: Theme[];
  current: number;
  onGo: (target: ContentsTarget) => void;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState(current);
  const [query, setQuery] = useState("");
  const chosenRef = useRef<HTMLButtonElement>(null);

  const shownSurahs = useMemo(() => {
    const q = fold(query.trim());
    if (!q) {
      return surahs;
    }
    return surahs.filter(
      (s) => String(s.number).startsWith(q) || fold(s.name).includes(q)
    );
  }, [surahs, query]);

  const surah = surahs.find((s) => s.number === chosen);
  const sections = useMemo(
    () => (surah ? sectionsFor(themes, surah) : []),
    [themes, surah]
  );

  // Open with the current surah in view.
  useEffect(() => {
    chosenRef.current?.scrollIntoView({ block: "center" });
    // Only on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Sheet label="Go to a surah or passage" title="Go to" onClose={onClose}>
      <div className="contents">
        <div className="contents-col">
          <label htmlFor="contents-surah" className="contents-head">
            Surahs
          </label>
          <input
            id="contents-surah"
            type="search"
            className="contents-search"
            placeholder="Name or number"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
          <ul className="contents-list" aria-label="Surahs">
            {shownSurahs.map((s) => (
              <li key={s.number}>
                <button
                  type="button"
                  ref={s.number === chosen ? chosenRef : undefined}
                  className="contents-item"
                  aria-pressed={s.number === chosen}
                  onClick={() => setChosen(s.number)}
                >
                  {`${s.number}. ${s.name}`}
                </button>
              </li>
            ))}
            {shownSurahs.length === 0 && (
              <li className="muted contents-empty">No surah by that name.</li>
            )}
          </ul>
        </div>
        <div className="contents-col">
          <p className="contents-head" id="contents-sections">
            {surah ? `Sections of ${surah.name}` : "Sections"}
          </p>
          <ul className="contents-list" aria-labelledby="contents-sections">
            {surah && (
              <li>
                <button
                  type="button"
                  className="contents-item"
                  onClick={() => onGo({ kind: "intro", surah: surah.number })}
                >
                  Introduction
                </button>
              </li>
            )}
            {surah &&
              sections.map((p) => (
                <li key={`${p.from}-${p.to}`}>
                  <button
                    type="button"
                    className="contents-item contents-section"
                    onClick={() =>
                      onGo({
                        kind: "verse",
                        surah: surah.number,
                        verse: p.from,
                      })
                    }
                  >
                    <span className="contents-range">{passageRange(p)}</span>
                    {p.theme ? (
                      <span className="contents-title">{p.theme}</span>
                    ) : null}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </div>
      <p className="muted contents-credit">{PASSAGE_CREDIT}</p>
    </Sheet>
  );
}
