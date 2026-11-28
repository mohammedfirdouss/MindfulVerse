import {
  INTRO_CREDIT,
  introSections,
  isIntroHeading,
} from "@mindfulverse/core/surahIntro";
import { useMemo } from "react";

/** The surah's introduction (Maududi) as fold-out sections, so a reader in a
 *  hurry opens only the part they want. "Why it was revealed" comes first.
 *  Text that comes before any heading is shown open. */
export default function IntroSections({ text }: { text: string }) {
  const sections = useMemo(() => introSections(text), [text]);
  return (
    <div className="stack">
      <div className="intro-sections">
        {sections.map((s, i) =>
          s.heading === null ? (
            <div key={i} className="tafsir intro-lead">
              {s.paragraphs.map((p, j) => (
                <p key={j}>{p}</p>
              ))}
            </div>
          ) : (
            <details key={i} className="fold">
              <summary>{s.heading}</summary>
              <div className="tafsir">
                {s.paragraphs.map((p, j) =>
                  isIntroHeading(p) ? <h3 key={j}>{p}</h3> : <p key={j}>{p}</p>
                )}
              </div>
            </details>
          )
        )}
      </div>
      <p className="muted" style={{ fontSize: "0.8rem", margin: 0 }}>
        {INTRO_CREDIT}
      </p>
    </div>
  );
}
