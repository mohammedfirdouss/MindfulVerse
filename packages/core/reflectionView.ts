// How a saved reflection is shown: feelings as tags, then the person's own
// words. Display only: nothing here changes what is saved.
import {
  EMPTY_REFLECTION,
  FEELINGS,
  NO_FEELING,
  reflectionBody,
} from "./reflectionPrompts";
import type { ReflectionDraft } from "./reflectionPrompts";
import { parseTadabburBody, PART_ORDER, TADABBUR_LABELS } from "./tadabburBody";
import type { PartKey, TadabburParts } from "./tadabburBody";
import type { JournalEntry } from "./types";

export interface ReflectionWords {
  key: PartKey | "body";
  /** Left out when the words stand on their own. */
  label?: string;
  text: string;
}

export interface ReflectionView {
  feelings: string[];
  words: ReflectionWords[];
}

const KNOWN_FEELINGS: ReadonlySet<string> = new Set([...FEELINGS, NO_FEELING]);

/** "Moved, Hopeful. It stayed with me" as tags and a note. Text that doesn't
 *  open with known feelings is all note, so nothing written is lost. */
function splitFeeling(text: string): { feelings: string[]; note: string } {
  const end = text.indexOf(".");
  const after = text.slice(end + 1);
  const feelings = text.slice(0, end).split(", ");
  const tagged =
    end !== -1 &&
    (after === "" || /^\s/u.test(after)) &&
    feelings.every((f) => KNOWN_FEELINGS.has(f));
  return tagged
    ? { feelings, note: after.trim() }
    : { feelings: [], note: text };
}

/** Every part with text, in the order bodies are written. Walks the whole
 *  PART_ORDER so no saved part, old or new, is ever left out. */
function viewParts(parts: TadabburParts): ReflectionView {
  const { feelings, note } = splitFeeling(parts.feeling ?? "");
  const words: ReflectionWords[] = note ? [{ key: "feeling", text: note }] : [];
  for (const key of PART_ORDER) {
    const text = parts[key];
    if (key === "feeling" || !text) {
      continue;
    }
    // Free writing needs no label, unless it would read as part of the
    // labelled words above it.
    const bare = key === "reflection" && words.every((w) => !w.label);
    words.push(
      bare ? { key, text } : { key, label: TADABBUR_LABELS[key], text }
    );
  }
  return { feelings, words };
}

export function viewReflection(body: string): ReflectionView {
  const parts = parseTadabburBody(body);
  return parts
    ? viewParts(parts)
    : { feelings: [], words: [{ key: "body", text: body }] };
}

/** The prompt to show with an entry. "Tadabbur on 18:104" only repeats the
 *  reference, so it is left out. */
export function shownPrompt(entry: JournalEntry): string {
  const repeats =
    entry.context?.kind === "tadabbur" &&
    entry.prompt === `Tadabbur on ${entry.context.ref}`;
  return repeats ? "" : entry.prompt;
}

/** A reflection on a verse that holds only feelings, as a draft to add words
 *  to. Null for anything else. */
export function feelingOnlyDraft(entry: JournalEntry): ReflectionDraft | null {
  const { feelings, words } = viewReflection(entry.body);
  if (
    entry.context?.kind !== "tadabbur" ||
    feelings.length === 0 ||
    words.length > 0
  ) {
    return null;
  }
  const noFeeling = feelings.includes(NO_FEELING);
  const draft = {
    ...EMPTY_REFLECTION,
    feelings: noFeeling ? [] : feelings,
    noFeeling,
    replaces: entry.id,
  };
  // Feeling words typed by hand may not all fit a draft: leave those alone.
  return reflectionBody(draft) === entry.body ? draft : null;
}

/** The draft an `edit=<entry id>` link opens, when that entry is on this
 *  verse and holds only feelings. */
export function draftToAddWords(
  entries: JournalEntry[],
  id: string | null | undefined,
  verseKey: string
): ReflectionDraft | null {
  const entry = entries.find((e) => e.id === id);
  return entry && entry.context?.ref === verseKey
    ? feelingOnlyDraft(entry)
    : null;
}
