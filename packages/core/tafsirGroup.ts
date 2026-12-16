// Ibn Kathir often explains a run of verses together, filed under the first.
// These helpers name the run, so a reader sees which verses a text covers.
import type { Ayah } from "./types";

/** The verses explained together with `ayah`, itself included. `indexed` is
 *  the surah's list of verses with an entry, ascending; `ayahs` is the whole
 *  surah. Empty when no entry covers the verse. */
export function tafsirGroup(
  indexed: readonly number[],
  ayahs: readonly Ayah[],
  ayah: number
): Ayah[] {
  const after = indexed.findIndex((n) => n > ayah);
  const from = indexed[(after === -1 ? indexed.length : after) - 1];
  if (from === undefined) {
    return [];
  }
  const next = indexed[after] ?? Number.POSITIVE_INFINITY;
  return ayahs.filter((a) => a.ayah >= from && a.ayah < next);
}

/** The whole surah as its groups, in order. */
export function tafsirGroups(
  indexed: readonly number[],
  ayahs: readonly Ayah[]
): Ayah[][] {
  return indexed
    .map((n) => tafsirGroup(indexed, ayahs, n))
    .filter((g) => g.length > 0);
}

function groupRange(group: readonly Ayah[]): string {
  const first = group[0]?.verseKey ?? "";
  const last = group.at(-1)?.verseKey ?? "";
  return first === last ? first : `${first} to ${last}`;
}

/** "Ibn Kathir on 50:12 to 50:15", or "Ibn Kathir on 2:255". */
export function tafsirHeading(group: readonly Ayah[]): string {
  return group.length === 0
    ? "Ibn Kathir"
    : `Ibn Kathir on ${groupRange(group)}`;
}

/** The line above a shared text, or null when it covers one verse. */
export function tafsirReadingLine(group: readonly Ayah[]): string | null {
  return group.length > 1
    ? `You are reading the tafsir of ${group.length} ayat, ${groupRange(group)}.`
    : null;
}

/** What opens the text: says so when it covers several verses. */
export function tafsirOpenLabel(
  group: readonly Ayah[],
  single = "Read the commentary"
): string {
  return group.length > 1 ? `Read the tafsir of ${group.length} ayat` : single;
}
