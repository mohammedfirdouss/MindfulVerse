import { track } from "@mindfulverse/core/analytics";
import {
  coveredPassages,
  surahPassages,
} from "@mindfulverse/core/circlePortion";
import type { Passage } from "@mindfulverse/core/circlePortion";
import { loadThemes } from "@mindfulverse/core/data";
import { addEntry } from "@mindfulverse/core/journal";
import {
  EMPTY_SURAH_REFLECTION,
  hasSurahReflection,
  passageKey,
  passageLine,
  SURAH_REFLECTION_PROMPTS,
  surahReflectionEntry,
} from "@mindfulverse/core/surahReflection";
import type { SurahReflectionDraft } from "@mindfulverse/core/surahReflection";
import { useEffect, useId, useState } from "react";

const P = SURAH_REFLECTION_PROMPTS;

/** A reflection on the whole surah: which passage spoke most, why, and
 *  anything else. Without passages it is a single open box. */
export default function SurahReflection({
  surah,
  ayahCount,
  onSaved,
}: {
  surah: number;
  ayahCount: number;
  onSaved?: () => void;
}) {
  const id = useId();
  const [passages, setPassages] = useState<Passage[]>([]);
  const [draft, setDraft] = useState<SurahReflectionDraft>(
    EMPTY_SURAH_REFLECTION
  );
  const [kept, setKept] = useState(false);

  useEffect(() => {
    let active = true;
    loadThemes()
      .then((themes) => {
        if (active) {
          const own = surahPassages(themes, surah);
          setPassages(own.length > 1 ? coveredPassages(own, ayahCount) : []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [surah, ayahCount]);

  function edit(patch: Partial<SurahReflectionDraft>) {
    setDraft((d) => ({ ...d, ...patch }));
    setKept(false);
  }

  function keep() {
    if (!hasSurahReflection(draft)) {
      return;
    }
    addEntry(surahReflectionEntry(surah, draft, passages));
    track({ context: "surah", type: "journal_save" });
    setDraft(EMPTY_SURAH_REFLECTION);
    setKept(true);
    onSaved?.();
  }

  return (
    <section className="card stack" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} style={{ fontSize: "1.15rem" }}>
        {P.heading}
      </h2>
      {passages.length > 0 && (
        <fieldset className="sr-passages">
          <legend className="tad-prompt">{P.passage}</legend>
          {passages.map((p) => (
            <label key={passageKey(p)} className="sr-option">
              <input
                type="radio"
                name={`${id}-passage`}
                checked={draft.passage === passageKey(p)}
                onChange={() => edit({ passage: passageKey(p) })}
              />
              <span>{passageLine(p)}</span>
            </label>
          ))}
          <label className="sr-option">
            <input
              type="radio"
              name={`${id}-passage`}
              checked={draft.passage === ""}
              onChange={() => edit({ passage: "" })}
            />
            <span>{P.noPassage}</span>
          </label>
        </fieldset>
      )}
      {draft.passage !== "" && (
        <>
          <label htmlFor={`${id}-why`} className="tad-prompt">
            {P.why}
          </label>
          <textarea
            id={`${id}-why`}
            rows={3}
            value={draft.why}
            onChange={(e) => edit({ why: e.target.value })}
            className="tad-input"
          />
        </>
      )}
      <label htmlFor={`${id}-more`} className="tad-prompt">
        {P.more}
      </label>
      <textarea
        id={`${id}-more`}
        rows={4}
        value={draft.more}
        onChange={(e) => edit({ more: e.target.value })}
        className="tad-input"
      />
      <div className="tad-keep">
        <button
          type="button"
          className="btn secondary"
          onClick={keep}
          disabled={!hasSurahReflection(draft)}
        >
          Keep in journal
        </button>
        <span className="muted tad-keep-note" role="status">
          {kept ? "Kept in your journal ✓" : ""}
        </span>
      </div>
    </section>
  );
}
