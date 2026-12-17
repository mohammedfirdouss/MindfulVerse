// How the journal screen names groups and finds the verses a share needs.
import { VERSE_KEY_RE } from "@mindfulverse/core/journalExport";
import type { JournalGroup } from "@mindfulverse/core/journalGroups";
import type { JournalEntry } from "@mindfulverse/core/types";

/** A group's heading (web Journal.tsx groupTitle). */
export function groupTitle(
  g: JournalGroup,
  surahNames: Map<number, string>,
  sessionTitles: Map<string, string>
): string {
  if (g.surah) {
    return surahNames.get(g.surah) ?? `Surah ${g.surah}`;
  }
  if (g.sessionId) {
    return sessionTitles.get(g.sessionId) ?? g.sessionId;
  }
  return "Other reflections";
}

/** The verse an entry was written about, when it carries one. */
export function entryVerseKey(entry: JournalEntry): string | null {
  const c = entry.context;
  return (c?.kind === "checkin" || c?.kind === "tadabbur") &&
    c.ref &&
    VERSE_KEY_RE.test(c.ref)
    ? c.ref
    : null;
}

/** Every verse key the export will need, de-duplicated (web exportInput). */
export function exportVerseKeys(entries: JournalEntry[]): string[] {
  return [
    ...new Set(
      entries
        .map((e) => e.context?.ref)
        .filter((r): r is string => !!r && VERSE_KEY_RE.test(r))
    ),
  ];
}
