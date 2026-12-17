import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
  removeItem: (k: string) => void store.delete(k),
  setItem: (k: string, v: string) => void store.set(k, v),
});

import {
  clearDrafts,
  openFollowUp,
  readFollowUpDraft,
  readSurahReflectionDraft,
  remapFollowUpDrafts,
  SURAH_REFLECTION_DRAFT_PREFIX,
  writeFollowUpDraft,
  writeSurahReflectionDraft,
} from "./drafts";
import {
  answerFollowUp,
  FOLLOW_UP_MAX_MS,
  FOLLOW_UP_MIN_MS,
} from "./followUps";
import { deleteEntry, replaceAll } from "./journal";
import { EMPTY_SURAH_REFLECTION } from "./surahReflection";
import { formatTadabburBody } from "./tadabburBody";

const typed = { more: "words", passage: "1-5", why: "because" };

describe("a surah's closing reflection", () => {
  beforeEach(() => store.clear());

  it("comes back for its own surah only", () => {
    writeSurahReflectionDraft(18, typed);
    expect(readSurahReflectionDraft(18)).toStrictEqual(typed);
    expect(readSurahReflectionDraft(19)).toStrictEqual(EMPTY_SURAH_REFLECTION);
  });

  it("leaves nothing once kept, or for the next person", () => {
    writeSurahReflectionDraft(18, typed);
    writeSurahReflectionDraft(18, EMPTY_SURAH_REFLECTION);
    expect(store.size).toBe(0);
    writeSurahReflectionDraft(18, typed);
    clearDrafts();
    expect(store.size).toBe(0);
  });

  it("survives unreadable text", () => {
    store.set(`${SURAH_REFLECTION_DRAFT_PREFIX}18`, "{bad");
    expect(readSurahReflectionDraft(18)).toStrictEqual(EMPTY_SURAH_REFLECTION);
  });
});

describe("a follow-up's note", () => {
  const now = new Date();
  const note = { answer: "Partly", note: "I called once" } as const;

  beforeEach(() => {
    store.clear();
    replaceAll(
      [
        {
          body: formatTadabburBody({ action: "call a friend" }),
          context: { kind: "tadabbur", ref: "94:5" },
          createdAt: now.getTime() - FOLLOW_UP_MIN_MS,
          id: "a",
          prompt: "p",
        },
      ],
      []
    );
  });

  it("comes back with the chosen answer, for its own entry only", () => {
    expect(openFollowUp(now).draft).toBeNull();
    writeFollowUpDraft("a", note);
    expect(openFollowUp(now)).toMatchObject({
      draft: note,
      due: { entry: { id: "a" } },
    });
    expect(readFollowUpDraft("b")).toBeNull();
  });

  it("is nothing without words, so the answer can be chosen again", () => {
    writeFollowUpDraft("a", note);
    writeFollowUpDraft("a", { answer: "Yes", note: "" });
    expect(openFollowUp(now).draft).toBeNull();
  });

  it("goes when the follow-up is answered, deleted or too old", () => {
    const { due } = openFollowUp(now);
    if (!due) {
      throw new Error("The follow-up should be due");
    }
    writeFollowUpDraft("a", note);
    openFollowUp(new Date(now.getTime() + FOLLOW_UP_MAX_MS));
    expect(readFollowUpDraft("a")).toBeNull();

    writeFollowUpDraft("a", note);
    answerFollowUp(due, "Yes", "", now, { lastActedDay: null, skipped: {} });
    openFollowUp(now);
    expect(readFollowUpDraft("a")).toBeNull();

    writeFollowUpDraft("b", note);
    deleteEntry("b");
    openFollowUp(now);
    expect(readFollowUpDraft("b")).toBeNull();
  });

  it("follows an entry given a new id, and goes with the other drafts", () => {
    writeFollowUpDraft("a", note);
    remapFollowUpDrafts(new Map([["a", "new"]]));
    expect(readFollowUpDraft("a")).toBeNull();
    expect(readFollowUpDraft("new")).toStrictEqual(note);
    clearDrafts();
    expect(readFollowUpDraft("new")).toBeNull();
  });

  it("survives unreadable text", () => {
    store.set("mindfulverse.followUpDraft.v1:a", '{"answer":"Maybe","note":1}');
    expect(openFollowUp(now).draft).toBeNull();
  });
});
