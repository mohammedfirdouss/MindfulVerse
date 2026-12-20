import { passageStars, STAR_COLUMNS } from "../pages/circles-view";
import { Star } from "./Star";

import "./khatm-stars.css";
import "./circle-passages.css";

/** How far into the surah the circle has come. It is the circle's place, and
 *  says nothing about who has read. */
export default function CirclePassages({
  current,
  total,
}: {
  current: number;
  total: number;
}) {
  const stars = passageStars(total, current);
  const rows = Math.ceil(stars.length / STAR_COLUMNS);
  return (
    <div className="circle-passages">
      <div className="star-panel" aria-hidden="true">
        <ol style={{ "--star-half-row": `${50 / rows}%` } as object}>
          {stars.map((n) => (
            <li key={n}>
              <div
                className={`star-cell is-${n < current ? "done" : n === current ? "today" : "todo"}`}
              >
                <Star n={n} />
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="circle-passage-line">{`Passage ${current} of ${total}`}</p>
    </div>
  );
}
