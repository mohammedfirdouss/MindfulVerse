import type { SurahMark } from "@mindfulverse/core/progress";

import "./star.css";

const BOX = 65;
const INNER = 0.7654;

/** An eight-pointed star of radius `r` in the middle of the box. */
function starPath(r: number): string {
  const points = Array.from({ length: 16 }, (_, k) => {
    const radius = k % 2 ? r * INNER : r;
    const angle = (k * Math.PI) / 8;
    const x = BOX / 2 + radius * Math.cos(angle);
    const y = BOX / 2 + radius * Math.sin(angle);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  return `M${points.join("L")}Z`;
}
const OUTER_STAR = starPath(31.3);
const INNER_STAR = starPath(26.3);
const CORE_STAR = starPath(18.8);

export function Star({ n }: { n: number | string }) {
  return (
    <span className="star">
      <svg viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true">
        <path className="star-outer" d={OUTER_STAR} />
        <path className="star-inner" d={INNER_STAR} />
      </svg>
      <span className="star-num">{n}</span>
    </span>
  );
}

/** "plain" is a number that isn't progress, such as a verse's. */
type StarTone = "done" | "today" | "late" | "todo" | "plain";

/** A surah's star in a list: blue once finished, gold for the one being
 *  pondered, a gold line for others begun. */
export function surahTone(mark: SurahMark | undefined): StarTone {
  return mark
    ? ({ current: "today", done: "done", started: "late" } as const)[mark]
    : "todo";
}

/** One star on its own. Say what its colour means in the row's own label. */
export function StarMark({
  n,
  tone = "plain",
  size = 42,
}: {
  n: number | string;
  tone?: StarTone;
  size?: number;
}) {
  const long = String(n).length > 2 ? " is-long" : "";
  return (
    <span
      className={`star-mark is-${tone}${long}`}
      style={{ fontSize: size, width: size }}
      aria-hidden="true"
    >
      <Star n={n} />
    </span>
  );
}

/** Pale joined stars beside a heading. Decoration only: never behind words. */
export function StarPattern({
  columns,
  rows,
  pitch = 78,
  opacity,
  className = "",
}: {
  columns: number;
  rows: number;
  pitch?: number;
  /** How strong the star in this column and row is, 0 to 1. */
  opacity?: (column: number, row: number) => number;
  className?: string;
}) {
  const cells = Array.from({ length: columns * rows }, (_, i) => ({
    column: i % columns,
    row: Math.floor(i / columns),
  }));
  return (
    <svg
      className={`star-pattern ${className}`}
      width={columns * pitch}
      height={rows * pitch}
      viewBox={`0 0 ${columns * BOX} ${rows * BOX}`}
      aria-hidden="true"
    >
      {cells.map(({ column, row }) => (
        <g
          key={`${column}-${row}`}
          transform={`translate(${column * BOX} ${row * BOX})`}
          opacity={opacity?.(column, row) ?? 1}
        >
          <path d={OUTER_STAR} />
          <path d={CORE_STAR} />
          {column > 0 && row > 0 && <path d="M0-6.5L6.5 0L0 6.5L-6.5 0Z" />}
        </g>
      ))}
    </svg>
  );
}
