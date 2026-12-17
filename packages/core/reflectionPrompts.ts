// The surah Tadabbur prompts: copy, the feelings list, and how a draft becomes
// a saved body. Platform-neutral; the web and Android screens render it.
import { formatTadabburBody } from "./tadabburBody";

export const FEELINGS = [
  "Peaceful",
  "Hopeful",
  "Grateful",
  "Moved",
  "Reassured",
  "Humbled",
  "Convicted",
  "Uneasy",
  "Afraid",
  "Confused",
  "Curious",
  "Longing",
] as const;

export const MAX_FEELINGS = 3;

/** For when nothing stirs: an answer in its own right, never shared to the
 *  feelings cloud and never mixed with the feelings above. */
export const NO_FEELING = "Nothing in particular";

export const PROMPT_INTRO =
  "There are no right answers. Be honest; only you see this.";

export const PROMPTS = {
  actionPlaceholder: "One thing you’ll do (optional)",
  feeling: "How did this verse make you feel?",
  feelingPlaceholder: "Say more, if you like…",
  freeWrite: "Write whatever is on your mind about this verse.",
  freeWriteBack: "Answer the questions instead",
  freeWriteOpen: "Just write",
  reminder: "What did it remind you of in your own life?",
  research: "Anything you want to look into further?",
  takeaway: "What’s your takeaway?",
} as const;

export interface ReflectionDraft {
  feelings: string[];
  /** "Nothing in particular" was picked; feelings stays empty. */
  noFeeling: boolean;
  feelingNote: string;
  /** Free writing in place of the questions ("Just write"). */
  freeWrite: string;
  reminder: string;
  takeaway: string;
  action: string;
  research: string;
  /** The kept entry this draft edits, so keeping it replaces that one. */
  replaces?: string;
}

export const EMPTY_REFLECTION: ReflectionDraft = {
  action: "",
  feelingNote: "",
  feelings: [],
  freeWrite: "",
  noFeeling: false,
  reminder: "",
  research: "",
  takeaway: "",
};

const TEXT_FIELDS = [
  "feelingNote",
  "reminder",
  "takeaway",
  "action",
  "research",
  "freeWrite",
] as const;

function cleanFeelings(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const picked: string[] = [];
  for (const word of value) {
    const known = FEELINGS.find((f) => f === word);
    if (known && !picked.includes(known)) {
      picked.push(known);
    }
  }
  return picked.slice(0, MAX_FEELINGS);
}

/** True when there is something worth keeping: a feeling or any real text. */
export function hasReflection(d: ReflectionDraft): boolean {
  return (
    cleanFeelings(d.feelings).length > 0 ||
    d.noFeeling ||
    TEXT_FIELDS.some((key) => d[key].trim() !== "")
  );
}

// The reflection is asked as four steps, in this order: feeling, reminder,
// takeaway (with the optional action), research.
const STEP_COUNT = 4;

/** Whether the question at `step` has anything in it yet (Next vs Skip). */
export function stepAnswered(d: ReflectionDraft, step: number): boolean {
  switch (step) {
    case 0: {
      return (
        d.feelings.length > 0 || d.noFeeling || d.feelingNote.trim() !== ""
      );
    }
    case 1: {
      return d.reminder.trim() !== "";
    }
    case 2: {
      return d.takeaway.trim() !== "" || d.action.trim() !== "";
    }
    default: {
      return d.research.trim() !== "";
    }
  }
}

/**
 * The step a draft reopens on: the first answered one, or 0 when nothing is
 * answered. An old migrated draft has no feeling, so it opens on its reminder.
 */
export function firstAnsweredStep(d: ReflectionDraft): number {
  for (let step = 0; step < STEP_COUNT; step += 1) {
    if (stepAnswered(d, step)) {
      return step;
    }
  }
  return 0;
}

/** Pick or unpick "Nothing in particular"; picking it clears any feelings. */
export function toggleNoFeeling(d: ReflectionDraft): ReflectionDraft {
  return d.noFeeling
    ? { ...d, noFeeling: false }
    : { ...d, feelings: [], noFeeling: true };
}

/** Pick or unpick one feeling; picking one clears "Nothing in particular". */
export function pickFeeling(d: ReflectionDraft, word: string): ReflectionDraft {
  return { ...d, feelings: toggleFeeling(d.feelings, word), noFeeling: false };
}

/** Whether a draft should open in "Just write" rather than the questions. */
export function opensAsFreeWrite(d: ReflectionDraft): boolean {
  return d.freeWrite.trim() !== "";
}

/** Toggle one feeling, never past MAX_FEELINGS, kept in display order. */
export function toggleFeeling(feelings: string[], word: string): string[] {
  if (feelings.includes(word)) {
    return feelings.filter((f) => f !== word);
  }
  if (feelings.length >= MAX_FEELINGS) {
    return feelings;
  }
  const next = new Set([...feelings, word]);
  return FEELINGS.filter((f) => next.has(f));
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/**
 * Accepts an old draft ({ lessons, stirs, action }), a new-shape draft, or
 * junk, and always returns a valid ReflectionDraft.
 */
export function migrateDraft(old: unknown): ReflectionDraft {
  if (!old || typeof old !== "object" || Array.isArray(old)) {
    return { ...EMPTY_REFLECTION, feelings: [] };
  }
  const o = old as Record<string, unknown>;
  const feelings = cleanFeelings(o.feelings);
  return {
    action: str(o.action),
    feelingNote: str(o.feelingNote),
    feelings,
    freeWrite: str(o.freeWrite),
    noFeeling: o.noFeeling === true && feelings.length === 0,
    reminder: str(o.reminder) || str(o.stirs),
    research: str(o.research),
    takeaway: str(o.takeaway) || str(o.lessons),
    ...(typeof o.replaces === "string" ? { replaces: o.replaces } : null),
  };
}

function feelingParagraph(d: ReflectionDraft): string {
  const words =
    cleanFeelings(d.feelings).join(", ") || (d.noFeeling ? NO_FEELING : "");
  const note = d.feelingNote.trim();
  if (words && note) {
    return `${words}. ${note}`;
  }
  return words ? `${words}.` : note;
}

export function reflectionBody(d: ReflectionDraft): string {
  return formatTadabburBody({
    action: d.action,
    feeling: feelingParagraph(d),
    reflection: d.freeWrite,
    reminder: d.reminder,
    research: d.research,
    takeaway: d.takeaway,
  });
}
