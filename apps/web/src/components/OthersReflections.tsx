import {
  READ_ON_QURANREFLECT,
  REFLECTIONS_CREDIT,
  REFLECTIONS_ELSEWHERE,
  REFLECTIONS_EMPTY,
  REFLECTIONS_FAILED,
  REFLECTIONS_HEADING,
  REFLECTIONS_LOADING,
  REFLECTIONS_MORE,
  REFLECTIONS_OPEN,
  REFLECTIONS_RETRY,
  clampReflection,
  loadReflections,
  verseReflectionsUrl,
} from "@mindfulverse/core/reflections";
import type {
  Reflection,
  ReflectionsView,
} from "@mindfulverse/core/reflections";
import type { Ayah } from "@mindfulverse/core/types";
import { useState } from "react";

import { fetchWithTimeout } from "../platform/fetchWithTimeout";
import { functionUrl } from "../platform/functionUrl";

/** Where the reflections function answers, or null in a build without
 *  Neon, which then shows no reflections. */
const REFLECTIONS_URL = functionUrl("reflections");

function ReflectionItem({ reflection }: { reflection: Reflection }) {
  const paragraphs = clampReflection(reflection.body);
  return (
    <li>
      <p className="reflection-author">{reflection.author}</p>
      <div className="tafsir">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      <a
        className="commentary-open"
        href={reflection.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        {READ_ON_QURANREFLECT}
      </a>
    </li>
  );
}

function ReflectionsSection({ ayah, base }: { ayah: Ayah; base: string }) {
  const [view, setView] = useState<ReflectionsView>({ status: "closed" });

  async function open() {
    setView({ status: "loading" });
    try {
      const reflections = await loadReflections(
        base,
        ayah.surah,
        ayah.ayah,
        fetchWithTimeout
      );
      setView({ reflections, status: "ready" });
    } catch {
      setView({ status: "failed" });
    }
  }

  return (
    <section className="related reflections" aria-label={REFLECTIONS_HEADING}>
      <h3 className="deeper-heading">{REFLECTIONS_HEADING}</h3>
      {view.status === "closed" && (
        <button
          type="button"
          className="commentary-open"
          onClick={() => void open()}
        >
          {REFLECTIONS_OPEN}
        </button>
      )}
      {view.status === "loading" && (
        <p className="muted" role="status">
          {REFLECTIONS_LOADING}
        </p>
      )}
      {view.status === "failed" && (
        <>
          <p className="muted" role="status">
            {REFLECTIONS_FAILED}
          </p>
          <button
            type="button"
            className="commentary-open"
            onClick={() => void open()}
          >
            {REFLECTIONS_RETRY}
          </button>
        </>
      )}
      {view.status === "ready" && (
        <>
          {view.reflections.length === 0 ? (
            <p className="muted">{REFLECTIONS_EMPTY}</p>
          ) : (
            <ul className="related-verses">
              {view.reflections.map((r) => (
                <ReflectionItem key={r.id} reflection={r} />
              ))}
            </ul>
          )}
          <a
            className="commentary-open"
            href={verseReflectionsUrl(ayah.surah, ayah.ayah)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {view.reflections.length === 0
              ? REFLECTIONS_ELSEWHERE
              : REFLECTIONS_MORE}
          </a>
          {view.reflections.length > 0 && (
            <p className="muted brief-credit">{REFLECTIONS_CREDIT}</p>
          )}
        </>
      )}
    </section>
  );
}

/** What others reflected on the verse, from QuranReflect, loaded only when
 *  asked for. Renders nothing in a build without the reflections function. */
export default function OthersReflections({ ayah }: { ayah: Ayah }) {
  if (!REFLECTIONS_URL) {
    return null;
  }
  // Keyed so a new verse starts closed.
  return (
    <ReflectionsSection
      key={ayah.verseKey}
      ayah={ayah}
      base={REFLECTIONS_URL}
    />
  );
}
