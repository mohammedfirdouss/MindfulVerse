// A reflection on the whole surah, written after its verses (or any time from
// the surah's page). The passage choices are the surah's own titled passages,
// shown exactly as the source writes them; nothing is generated.
import type { Passage } from "./circlePortion";
import { formatTadabburBody } from "./tadabburBody";
import type { JournalEntry } from "./types";

export const SURAH_REFLECTION_PROMPTS = {
  choose: "Choose a passage (optional)",
  heading: "Reflect on the whole surah",
  more: "Anything else on your mind about this surah?",
  noPassage: "None in particular",
  passage: "Which passage did you connect to most?",
  why: "Why that one?",
} as const;

/** The entry's prompt, as it appears in the journal. */
export const SURAH_REFLECTION_ENTRY_PROMPT = "Reflecting on the whole surah";

export interface SurahReflectionDraft {
  /** The chosen passage as "from-to", or "" for none. */
  passage: string;
  why: string;
  more: string;
}

export const EMPTY_SURAH_REFLECTION: SurahReflectionDraft = {
  more: "",
  passage: "",
  why: "",
};

export const passageKey = (p: Passage): string => `${p.from}-${p.to}`;

/** "Verse 7" or "Verses 7 to 12". */
export function passageRange(p: Passage): string {
  return p.from === p.to ? `Verse ${p.from}` : `Verses ${p.from} to ${p.to}`;
}

/** "Verses 1 to 5: <title>", or the range alone where the source has no
 *  title. */
export function passageLine(p: Passage): string {
  return p.theme ? `${passageRange(p)}: ${p.theme}` : passageRange(p);
}

export function hasSurahReflection(d: SurahReflectionDraft): boolean {
  // "Why" belongs to a chosen passage; without one it is not kept.
  return d.passage !== "" || d.more.trim() !== "";
}

/** A passage known only by its key: a draft can come back before the surah's
 *  passages load, and its words must not be dropped. */
function fromKey(key: string): Passage | null {
  const [from, to] = key.split("-").map(Number);
  return from && to ? { from, theme: "", to } : null;
}

export function surahReflectionBody(
  d: SurahReflectionDraft,
  passages: Passage[]
): string {
  const chosen =
    passages.find((p) => passageKey(p) === d.passage) ?? fromKey(d.passage);
  return formatTadabburBody({
    connected: chosen ? passageLine(chosen) : "",
    reflection: d.more,
    why: chosen ? d.why : "",
  });
}

/** The journal entry for a reflection, without an id or time. */
export function surahReflectionEntry(
  surah: number,
  d: SurahReflectionDraft,
  passages: Passage[]
): Pick<JournalEntry, "prompt" | "body" | "context"> {
  return {
    body: surahReflectionBody(d, passages),
    context: { kind: "surah", ref: String(surah) },
    prompt: SURAH_REFLECTION_ENTRY_PROMPT,
  };
}
