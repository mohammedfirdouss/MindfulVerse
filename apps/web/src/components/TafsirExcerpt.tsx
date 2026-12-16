import {
  commentaryParagraphs,
  excerptCount,
} from "@mindfulverse/core/commentaryText";
import { useState } from "react";

/** The opening of a long commentary entry, verbatim, with the rest one tap
 *  away. It stops at a paragraph's end, never mid-thought. */
export default function TafsirExcerpt({
  text,
  limit,
  moreLabel,
}: {
  text: string;
  /** About how many characters to open with. */
  limit?: number;
  /** Names the button's verses for screen readers. */
  moreLabel?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const paragraphs = commentaryParagraphs(text);
  const count = excerptCount(paragraphs, limit);
  const shown = expanded ? paragraphs : paragraphs.slice(0, count);
  return (
    <div>
      {shown.map((p, i) => (
        <p key={i} style={{ margin: i === 0 ? 0 : "0.8em 0 0" }}>
          {p}
        </p>
      ))}
      {count < paragraphs.length && !expanded && (
        <button
          type="button"
          className="commentary-open"
          style={{ marginTop: 10 }}
          aria-label={moreLabel}
          onClick={() => setExpanded(true)}
        >
          Read the full commentary
        </button>
      )}
    </div>
  );
}
