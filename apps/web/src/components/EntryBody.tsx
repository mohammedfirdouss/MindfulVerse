import { viewReflection } from "@mindfulverse/core/reflectionView";
import type { ReflectionView } from "@mindfulverse/core/reflectionView";

import "../pages/surah-journal.css";

function FeelingTags({ feelings }: { feelings: string[] }) {
  return feelings.length > 0 ? (
    <ul className="feeling-tags" aria-label="How it made you feel">
      {feelings.map((f) => (
        <li key={f}>{f}</li>
      ))}
    </ul>
  ) : null;
}

/** A reflection: feelings as tags, then the words as they were written. */
export function ReflectionText({ view }: { view: ReflectionView }) {
  return (
    <>
      <FeelingTags feelings={view.feelings} />
      {view.words.map((w) => (
        <p key={w.key} className="sj-part reflection-words">
          {w.label && <span className="sj-label">{w.label}</span>}
          {w.text}
        </p>
      ))}
    </>
  );
}

/** A journal entry's text. Same on every page. */
export default function EntryBody({ body }: { body: string }) {
  return <ReflectionText view={viewReflection(body)} />;
}
