import { markBounds, markPath } from "@mindfulverse/core/brand";
// The section icons and the mark on dyed cloth.
import type { ReactNode } from "react";

export function Icon({
  children,
  size = 22,
}: {
  children: ReactNode;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** Tadabbur: ripples spreading from a still point. */
export function TadabburIcon() {
  return (
    <Icon>
      <path
        d="M12 9.6 14.4 12 12 14.4 9.6 12Z"
        fill="currentColor"
        stroke="none"
      />
      <circle cx="12" cy="12" r="5.6" />
      <circle cx="12" cy="12" r="9.4" strokeDasharray="2.2 2.6" />
    </Icon>
  );
}

/** A heart: turning toward the day's verse. */
export function HeartIcon() {
  return (
    <Icon>
      <path d="M12 20.2S3.6 15.2 3.6 9.5c0-2.8 2.2-4.7 4.5-4.7 1.6 0 3 .9 3.9 2.2.9-1.3 2.3-2.2 3.9-2.2 2.3 0 4.5 1.9 4.5 4.7 0 5.7-8.4 10.7-8.4 10.7Z" />
    </Icon>
  );
}

/** A chevron for rows that open somewhere. */
export function ChevronIcon() {
  return (
    <Icon size={18}>
      <path d="M9 5l7 7-7 7" strokeWidth="2" />
    </Icon>
  );
}

/** The MindfulVerse mark: تدبر in square Kufic, left pale inside an indigo tile
 *  (packages/core/brand.ts). Decorative; pair it with the visible name. */
export function BrandMark({ size = 28 }: { size?: number }) {
  const b = markBounds();
  const span = Math.max(b.width, b.height);
  const box = span / (1 - 2 * 0.16);
  const ox = b.minX - (box - b.width) / 2;
  const oy = b.minY - (box - b.height) / 2;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox={`${ox} ${oy} ${box} ${box}`}
      style={{ display: "block", flex: "none" }}
    >
      <rect
        x={ox}
        y={oy}
        width={box}
        height={box}
        rx={box * 0.22}
        fill="var(--indigo)"
      />
      <path d={markPath()} fill="var(--cotton)" />
    </svg>
  );
}

/** The same mark woven into dyed cloth, without its tile. */
export function ClothMark() {
  const b = markBounds();
  return (
    <svg
      className="cloth-mark"
      aria-hidden="true"
      focusable="false"
      viewBox={`${b.minX} ${b.minY} ${b.width} ${b.height}`}
    >
      <path d={markPath()} fill="currentColor" />
    </svg>
  );
}
