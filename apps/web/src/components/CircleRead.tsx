// "I've read this week's verses" and how many in the circle have: a number,
// never who. The tick shows only to a member, and only once the server answers
// with a count for the verses shown, so a server without the feature shows
// nothing at all. Phone: Circles/CircleRead.tsx.
import {
  canMarkRead,
  circleReadLine,
  markCircleRead,
  readTickLabel,
} from "@mindfulverse/core/circleReads";
import type { CircleReads } from "@mindfulverse/core/circleReads";
import type { Circle } from "@mindfulverse/core/circles";
import { useState } from "react";

import { StarMark } from "./Star";

export default function CircleRead({
  circle,
  joined,
  members,
  reads,
  onReads,
}: {
  circle: Circle;
  joined: boolean;
  members: number | null;
  reads: CircleReads | null;
  onReads: (reads: CircleReads) => void;
}) {
  // What the tick shows while the server is asked; the answer replaces it.
  const [pending, setPending] = useState<boolean | null>(null);
  const line = circleReadLine(reads, members, circle);
  const offered = canMarkRead(reads, circle, joined);
  if (!offered && line === null) {
    return null;
  }
  const mine = pending ?? reads?.mine ?? false;

  async function toggle() {
    if (pending !== null) {
      return;
    }
    const next = !mine;
    setPending(next);
    const answer = await markCircleRead(circle, next);
    setPending(null);
    if (answer) {
      onReads(answer);
    }
  }

  return (
    <div className="circle-read">
      {offered && (
        <button
          type="button"
          className="circle-read-tick"
          aria-pressed={mine}
          onClick={() => void toggle()}
        >
          <StarMark n="" tone={mine ? "done" : "todo"} size={30} />
          <span>{readTickLabel(circle)}</span>
        </button>
      )}
      <p className="circle-count" aria-live="polite">
        {line}
      </p>
    </div>
  );
}
