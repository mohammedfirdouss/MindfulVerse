import { track } from "@mindfulverse/core/analytics";
import {
  coveredPassages,
  surahPassages,
} from "@mindfulverse/core/circlePortion";
import type { Passage } from "@mindfulverse/core/circlePortion";
import { loadThemes } from "@mindfulverse/core/data";
import {
  readSurahReflectionDraft,
  writeSurahReflectionDraft,
} from "@mindfulverse/core/drafts";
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

import SaveFailed from "./SaveFailed";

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
  const [draft, setDraft] = useState<SurahReflectionDraft>(() =>
    readSurahReflectionDraft(surah)
  );
  const [kept, setKept] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadThemes()
      .then((themes) => {
        if (active) {
          const own = surahPassages(themes, surah);
          const covered = own.length > 0 ? coveredPassages(own, ayahCount) : [];
          setPassages(covered.length > 1 ? covered : []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [surah, ayahCount]);

  function edit(patch: Partial<SurahReflectionDraft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    writeSurahReflectionDraft(surah, next);
    setKept(false);
  }

  function keep() {
    if (!hasSurahReflection(draft)) {
      return;
    }
    try {
      addEntry(surahReflectionEntry(surah, draft, passages));
    } catch {
      setSaveFailed(true);
      return;
    }
    setSaveFailed(false);
    track({ context: "surah", type: "journal_save" });
    setDraft(EMPTY_SURAH_REFLECTION);
    writeSurahReflectionDraft(surah, EMPTY_SURAH_REFLECTION);
    setKept(true);
    onSaved?.();
  }

  return (
    <section className="card stack" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} style={{ fontSize: "1.15rem" }}>
        {P.heading}
      </h2>
      {passages.length > 0 && (
        <>
          <label htmlFor={`${id}-passage`} className="tad-prompt">
            {P.passage}
          </label>
          <select
            id={`${id}-passage`}
            className="tad-input sr-select"
            value={draft.passage}
            onChange={(e) => edit({ passage: e.target.value })}
          >
            <option value="">{P.choose}</option>
            {passages.map((p) => (
              <option key={passageKey(p)} value={passageKey(p)}>
                {passageLine(p)}
              </option>
            ))}
          </select>
        </>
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
      {saveFailed && <SaveFailed />}
    </section>
  );
}
