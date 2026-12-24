// "I've read this week's verses": a member ticks that they've read the
// circle's current portion, and everyone sees only how many have. Like the
// member count, a person is this device's install id and nothing else; see
// migrations/20261224100000_circle-reads.sql. The server keeps one tick per
// install and circle, and clears a circle's ticks when its owner moves to other
// verses, so the count always belongs to the portion shown. Until that
// migration is live every call here resolves to null, and the apps show
// neither the tick nor the count.
import { isCircleCode, isCircleJoined, parseVerseNumber } from "./circles";
import type { Circle } from "./circles";
import { getInstallId } from "./installId";
import { backend } from "./sync/backend";

export interface CircleReads {
  /** Members who have read the portion below; counted on the server. */
  read: number;
  /** Whether this device is one of them. */
  mine: boolean;
  /** The portion the count is for: the circle's portion on the server now. */
  surah: number;
  verse: number | null;
  verseEnd: number | null;
}

type Portion = Pick<Circle, "surah" | "verse" | "verseEnd">;

interface ApiResponse<T> {
  data: T | null;
  error: unknown;
}

export type CircleReadsCall = (
  fn: "circle_read_count" | "circle_mark_read",
  args: Record<string, string | number | boolean | null>
) => Promise<ApiResponse<unknown>>;

const callServer: CircleReadsCall = async (fn, args) => {
  const db = await backend.database();
  return await db.rpc(fn, args);
};

/** Below this, the count isn't shown, as with the other circle counts. */
const MIN_SHOWN_READ = 2;

/** The one row both functions return, or null for anything else (no row for
 *  a code that isn't a circle, or an older server's error body). */
export function readsFromRows(data: unknown): CircleReads | null {
  const row = (Array.isArray(data) ? data[0] : data) as Record<
    string,
    unknown
  > | null;
  if (!row || typeof row !== "object") {
    return null;
  }
  const read = Number(row.read_count);
  const surah = Number(row.surah);
  if (!Number.isInteger(read) || read < 0 || !Number.isInteger(surah)) {
    return null;
  }
  const verse = parseVerseNumber(row.verse);
  return {
    mine: row.mine === true,
    read,
    surah,
    verse,
    verseEnd: verse === null ? null : parseVerseNumber(row.verse_end),
  };
}

/** True when the count is for the portion this circle shows. A count fetched
 *  after the owner moved on is never shown against the older verses. */
export function readsMatch(
  reads: CircleReads | null,
  circle: Portion
): boolean {
  return (
    reads !== null &&
    circle.verse !== null &&
    reads.surah === circle.surah &&
    reads.verse === circle.verse &&
    reads.verseEnd === circle.verseEnd
  );
}

/** How many have read the circle's current portion, and whether this device
 *  has. Null on any error, which includes a server without the feature. */
export async function fetchCircleReads(
  code: string,
  call: CircleReadsCall = callServer
): Promise<CircleReads | null> {
  if (!isCircleCode(code)) {
    return null;
  }
  try {
    const { data, error } = await call("circle_read_count", {
      p_code: code,
      p_install_id: getInstallId(),
    });
    return error ? null : readsFromRows(data);
  } catch {
    return null;
  }
}

/** Ticks or unticks this device's read of the portion the circle shows, for
 *  a circle joined on this device. The server ignores a portion the owner has
 *  moved on from, and answers with the count as it stands, so the result is
 *  always the truth to show. Null on any error; never rejects. */
export async function markCircleRead(
  circle: Pick<Circle, "code" | "surah" | "verse" | "verseEnd">,
  read: boolean,
  call: CircleReadsCall = callServer
): Promise<CircleReads | null> {
  if (
    !isCircleCode(circle.code) ||
    circle.verse === null ||
    !isCircleJoined(circle.code)
  ) {
    return null;
  }
  try {
    const { data, error } = await call("circle_mark_read", {
      p_code: circle.code,
      p_install_id: getInstallId(),
      p_read: read,
      p_surah: circle.surah,
      p_verse: circle.verse,
      p_verse_end: circle.verseEnd,
    });
    return error ? null : readsFromRows(data);
  } catch {
    return null;
  }
}

/** Whether the tick can be offered: the server has the feature, its count is
 *  for these verses, and this device is in the circle. */
export function canMarkRead(
  reads: CircleReads | null,
  circle: Portion,
  joined: boolean
): boolean {
  return joined && readsMatch(reads, circle);
}

/** "this week’s verses", or "this week’s verse" for a single verse. */
export function portionWords(circle: Pick<Circle, "verseEnd">): string {
  return circle.verseEnd === null ? "this week’s verse" : "this week’s verses";
}

/** The tick's label. It stays the same whether ticked or not; the state is
 *  shown and announced separately. */
export function readTickLabel(circle: Pick<Circle, "verseEnd">): string {
  return `I’ve read ${portionWords(circle)}`;
}

/** "4 of 7 have read this week’s verses." Only a number, never who. Null
 *  below 2, like the other circle counts, and for a count that isn't for the
 *  verses shown. The "of 7" is left out when the member count is unknown,
 *  below 2, or behind the read count (the two are fetched apart). */
export function circleReadLine(
  reads: CircleReads | null,
  members: number | null,
  circle: Portion
): string | null {
  if (!reads || !readsMatch(reads, circle) || reads.read < MIN_SHOWN_READ) {
    return null;
  }
  const words = portionWords(circle);
  const ofMembers =
    members !== null &&
    Number.isInteger(members) &&
    members >= MIN_SHOWN_READ &&
    members >= reads.read;
  return ofMembers
    ? `${reads.read} of ${members} have read ${words}.`
    : `${reads.read} have read ${words}.`;
}
