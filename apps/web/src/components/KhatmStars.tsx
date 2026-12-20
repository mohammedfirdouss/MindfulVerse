import type { StarState } from "./khatmText";
import { Star } from "./Star";

import "./khatm-stars.css";

const STATUS: Record<StarState, string> = {
  done: "Done",
  "done-today": "Done",
  late: "Waiting",
  today: "Today",
  todo: "",
};
const SPOKEN: Record<StarState, string> = {
  done: ", done",
  "done-today": ", done, today",
  late: ", still waiting",
  today: ", today",
  todo: "",
};

/** The plan as one cloth of stars: thirty in a pattern, or seven down the
 *  side with what each covers. Stars are buttons when `onPick` is given. */
export default function KhatmStars({
  length,
  label,
  word,
  stateOf,
  rangeOf,
  picked = null,
  onPick,
}: {
  length: number;
  label: string;
  /** "Juz" or "Manzil". */
  word: string;
  stateOf: (n: number) => StarState;
  /** The surahs part `n` covers, shown beside the seven. */
  rangeOf?: (n: number) => string;
  picked?: number | null;
  onPick?: (n: number) => void;
}) {
  return (
    <div className={`star-panel${rangeOf ? " is-week" : ""}`}>
      <ol aria-label={label}>
        {Array.from({ length }, (_, i) => i + 1).map((n) => {
          const state = stateOf(n);
          const range = rangeOf?.(n);
          const body = (
            <>
              <Star n={n} />
              {range && (
                <>
                  <span className="star-range">{range}</span>
                  <span className="star-status">{STATUS[state]}</span>
                </>
              )}
            </>
          );
          return (
            <li key={n}>
              {onPick ? (
                <button
                  type="button"
                  className={`star-cell is-${state}`}
                  aria-label={`${word} ${n}${range ? `, ${range}` : ""}${SPOKEN[state]}`}
                  aria-expanded={picked === n}
                  onClick={() => onPick(n)}
                >
                  {body}
                </button>
              ) : (
                <div className={`star-cell is-${state}`}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
