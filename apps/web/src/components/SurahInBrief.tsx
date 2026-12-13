import { BRIEF_CREDIT } from "@mindfulverse/core/brief";
import { surahPassages } from "@mindfulverse/core/circlePortion";
import { loadSurahBrief, loadThemes } from "@mindfulverse/core/data";
import {
  explanationRange,
  IN_BRIEF_HEADING,
  IN_BRIEF_LEAD,
  PASSAGE_CREDIT,
  surahInBrief,
} from "@mindfulverse/core/surahInBrief";
import type { BriefPassage } from "@mindfulverse/core/surahInBrief";
import { passageRange } from "@mindfulverse/core/surahReflection";
import { useEffect, useState } from "react";

/** The whole surah in short explanations, passage by passage, every passage
 *  folded. A help, never a blocker: hidden if its data can't load. */
export default function SurahInBrief({
  surah,
  ayahCount,
}: {
  surah: number;
  ayahCount: number;
}) {
  const [passages, setPassages] = useState<BriefPassage[]>([]);

  useEffect(() => {
    let active = true;
    setPassages([]);
    Promise.all([loadThemes(), loadSurahBrief(surah)])
      .then(([themes, brief]) => {
        if (active) {
          setPassages(
            surahInBrief(surahPassages(themes, surah), brief, ayahCount)
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [surah, ayahCount]);

  if (passages.length === 0) {
    return null;
  }
  return (
    <section className="card in-brief" aria-label={IN_BRIEF_HEADING}>
      <details className="fold in-brief-fold">
        <summary>
          <span className="in-brief-heading">{IN_BRIEF_HEADING}</span>
          <span className="fold-range">{`${passages.length} ${
            passages.length === 1 ? "passage" : "passages"
          }`}</span>
        </summary>
        <div className="stack">
          <p className="muted" style={{ margin: 0 }}>
            {IN_BRIEF_LEAD}
          </p>
          <div className="intro-sections">
            {passages.map((p) => (
              <details key={`${p.from}-${p.to}`} className="fold">
                <summary>
                  <span className="fold-range">{passageRange(p)}</span>
                  {p.theme ? (
                    <span>{p.theme}</span>
                  ) : (
                    <span className="muted">No title in the source</span>
                  )}
                </summary>
                <div className="tafsir">
                  {p.explanations.map((e) => (
                    <div key={e.from} className="in-brief-explanation">
                      {p.explanations.length > 1 ? (
                        <p className="soft in-brief-range">
                          {explanationRange(e)}
                        </p>
                      ) : null}
                      {e.paragraphs.map((text, i) => (
                        <p key={i}>{text}</p>
                      ))}
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
          <p className="muted" style={{ fontSize: "0.8rem", margin: 0 }}>
            {`${BRIEF_CREDIT}. ${PASSAGE_CREDIT}`}
          </p>
        </div>
      </details>
    </section>
  );
}
