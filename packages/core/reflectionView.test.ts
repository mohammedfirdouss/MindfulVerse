import { describe, expect, it } from "vitest";

import { EMPTY_REFLECTION, reflectionBody } from "./reflectionPrompts";
import {
  draftToAddWords,
  feelingOnlyDraft,
  shownPrompt,
  viewReflection,
} from "./reflectionView";
import { PART_ORDER, TADABBUR_LABELS } from "./tadabburBody";
import type { JournalEntry } from "./types";

const entry = (body: string, ref = "18:104"): JournalEntry => ({
  body,
  context: { kind: "tadabbur", ref },
  createdAt: 1,
  id: "a",
  prompt: `Tadabbur on ${ref}`,
});

describe(viewReflection, () => {
  it("shows feelings as tags and the note as plain words", () => {
    const body = reflectionBody({
      ...EMPTY_REFLECTION,
      feelingNote: "It stayed with me. All day.",
      feelings: ["Hopeful", "Moved"],
    });
    expect(viewReflection(body)).toStrictEqual({
      feelings: ["Hopeful", "Moved"],
      words: [{ key: "feeling", text: "It stayed with me. All day." }],
    });
  });

  it("keeps a note that doesn't open with known feelings whole", () => {
    for (const note of ["Tired. But glad", "Moved by it", "Moved.away", "no"]) {
      expect(viewReflection(`Feeling: ${note}`)).toStrictEqual({
        feelings: [],
        words: [{ key: "feeling", text: note }],
      });
    }
  });

  it("never leaves out a saved part", () => {
    const body = PART_ORDER.map(
      (key) => `${TADABBUR_LABELS[key]}: text of ${key}`
    ).join("\n\n");
    expect(viewReflection(body).words.map((w) => w.text)).toStrictEqual(
      PART_ORDER.map((key) => `text of ${key}`)
    );
  });

  it("labels free writing only when labelled words come before it", () => {
    expect(
      viewReflection("Reflection: one\n\nAction: two").words
    ).toStrictEqual([
      { key: "reflection", text: "one" },
      { key: "action", label: "Action", text: "two" },
    ]);
    expect(
      viewReflection("Takeaway: one\n\nReflection: two").words[1].label
    ).toBe("Reflection");
  });

  it("shows text without labels as written", () => {
    expect(viewReflection("just\n\nthis").words).toStrictEqual([
      { key: "body", text: "just\n\nthis" },
    ]);
  });
});

describe(shownPrompt, () => {
  it("drops only the prompt that repeats the reference", () => {
    expect(shownPrompt(entry("x"))).toBe("");
    expect(shownPrompt({ ...entry("x"), prompt: "Why I'm reading it" })).toBe(
      "Why I'm reading it"
    );
  });
});

describe(feelingOnlyDraft, () => {
  it("round-trips a reflection that is only feelings", () => {
    for (const draft of [
      { ...EMPTY_REFLECTION, feelings: ["Hopeful", "Moved"] },
      { ...EMPTY_REFLECTION, noFeeling: true },
    ]) {
      expect(feelingOnlyDraft(entry(reflectionBody(draft)))).toStrictEqual({
        ...draft,
        replaces: "a",
      });
    }
  });

  it("is null once there are words", () => {
    expect(feelingOnlyDraft(entry("Feeling: Moved. Yes"))).toBeNull();
    expect(feelingOnlyDraft(entry("free text"))).toBeNull();
  });

  it("is null when a draft could not hold every word", () => {
    for (const body of [
      "Feeling: Moved, Hopeful, Grateful, Peaceful.",
      "Feeling: Moved, Nothing in particular.",
    ]) {
      expect(feelingOnlyDraft(entry(body))).toBeNull();
    }
  });
});

describe(draftToAddWords, () => {
  it("finds the entry only for its own verse", () => {
    const entries = [entry("Feeling: Moved.")];
    expect(draftToAddWords(entries, "a", "18:104")?.feelings).toStrictEqual([
      "Moved",
    ]);
    expect(draftToAddWords(entries, "a", "18:105")).toBeNull();
    expect(draftToAddWords(entries, "gone", "18:104")).toBeNull();
    expect(draftToAddWords(entries, null, "18:104")).toBeNull();
  });
});
