// Everything read back from storage, checked on random data: no stored value
// can throw or wipe what is good beside it, and real data comes back as saved.
import * as fc from "fast-check";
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

import { recordActiveDay } from "./activeDays";
import { getEvents, track, trackAppOpen } from "./analytics";
import {
  getClosedCircleNames,
  getJoinedCircles,
  joinCircle,
  recordCircleReflection,
  setCircleMemberCall,
  touchCircleMembership,
} from "./circles";
import type { Circle } from "./circles";
import { getCircleSurah } from "./circleSurah";
import { readCheckinDraft, writeCheckinDraft } from "./drafts";
import { getCloudOptIn, getFeelingCloudId } from "./feelingCloud";
import {
  loadFollowUpState,
  saveFollowUpState,
  skipFollowUp,
} from "./followUps";
import type { FollowUpState } from "./followUps";
import { parseKhatm, readKhatm } from "./khatm";
import {
  currentStreak,
  daysAway,
  getLastRead,
  getLocalProgress,
  latestSurahTadabbur,
  recordLastRead,
  recordSessionComplete,
  recordSessionStep,
  recordSurahTadabbur,
  recordVisit,
  replaceLocalProgress,
} from "./progress";
import { getReadView, getSizeKey, SIZES } from "./readingPrefs";
import { FEELINGS, EMPTY_REFLECTION } from "./reflectionPrompts";
import type { ReflectionDraft } from "./reflectionPrompts";
import { readSessionDraft, writeSessionDraft } from "./sessionDraft";
import { mergeProgress } from "./sync/merge";
import { isDirty } from "./syncFlags";
import { loadTadabburDrafts, saveTadabburDraft } from "./tadabburDrafts";
import type { LocalProgress } from "./types";

const VISITS = "mindfulverse.visits.v1";
const SESSIONS = "mindfulverse.sessionProgress.v1";
const SURAHS = "mindfulverse.surahTadabbur.v1";
const LAST_READ = "mindfulverse.lastRead.v1";
const CIRCLES = "mindfulverse.circles.v2";
const OLD_CIRCLE = "mindfulverse.circle.v1";
const TOUCHED = "mindfulverse.circleTouched.v1";
const REFLECTED = "mindfulverse.circleReflection.v1";
const EVENTS = "mindfulverse.events.v1";
const SESSION_DRAFT = "mindfulverse.sessionDraft.v1:s";
const TADABBUR_DRAFT = "mindfulverse.tadabburDrafts.v1:2";

const KEYS = [
  VISITS,
  SESSIONS,
  SURAHS,
  LAST_READ,
  CIRCLES,
  OLD_CIRCLE,
  TOUCHED,
  REFLECTED,
  EVENTS,
  SESSION_DRAFT,
  TADABBUR_DRAFT,
  "mindfulverse.activeDay.v1",
  "mindfulverse.checkinDraft.v1",
  "mindfulverse.circleSurah.v1",
  "mindfulverse.circlesClosed.v1",
  "mindfulverse.feelingCloud.v1",
  "mindfulverse.feelingCloudId.v1",
  "mindfulverse.firstSeen.v1",
  "mindfulverse.followups.v1",
  "mindfulverse.installId.v1",
  "mindfulverse.khatm.v1",
  "mindfulverse.readScale.v1",
  "mindfulverse.readView.v1",
  "mindfulverse.sync.dirty.v1",
];

const DAY = "2026-12-08";
const noon = new Date(2026, 11, 8, 12);
const sent = async () => null;
setCircleMemberCall(sent);

const circle: Circle = {
  code: "abcdef",
  name: "Friday friends",
  surah: 67,
  updatedAt: 5,
  verse: 1,
  verseEnd: 5,
};

const put = (key: string, value: unknown) =>
  store.set(key, JSON.stringify(value));
const stored = (key: string): unknown => JSON.parse(store.get(key) ?? "null");

beforeEach(() => {
  store.clear();
});

async function useEverything(): Promise<void> {
  getLocalProgress();
  currentStreak();
  daysAway();
  latestSurahTadabbur();
  getReadView();
  getCloudOptIn();
  getFeelingCloudId();
  getCircleSurah();
  getClosedCircleNames();
  isDirty();
  readCheckinDraft();
  recordVisit();
  recordSessionStep("s", 1);
  recordSessionComplete("s");
  recordSurahTadabbur(2, 5);
  recordLastRead(2, 5);
  trackAppOpen();
  saveFollowUpState(skipFollowUp(loadFollowUpState(), "e", noon));
  saveTadabburDraft(2, "2:1", { ...EMPTY_REFLECTION, takeaway: "t" });
  writeSessionDraft("s", { action: "", body: "b" });
  joinCircle(circle);
  await touchCircleMembership(circle.code, noon, sent);
  await recordCircleReflection(noon, sent);
  await recordActiveDay("web", noon, sent);
}

/** Shapes close to real ones, so the inner guards are reached too. */
const nearly = fc.oneof(
  fc.jsonValue(),
  fc.array(
    fc.record({
      code: fc.constantFrom("abcdef", "ghjkmn", 3),
      e: fc.jsonValue(),
      name: fc.jsonValue(),
      surah: fc.constantFrom(2, "2", null),
      t: fc.jsonValue(),
      updatedAt: fc.oneof(fc.jsonValue(), fc.constant(1e300)),
    })
  ),
  fc.dictionary(
    fc.constantFrom("1", "2", "s", "2:1", "surah", "at", "ayah", "skipped"),
    fc.oneof(
      fc.jsonValue(),
      fc.record({
        ayah: fc.jsonValue(),
        completedAt: fc.jsonValue(),
        step: fc.jsonValue(),
        updatedAt: fc.jsonValue(),
      })
    )
  )
);
const damagedText = fc.oneof(
  nearly.map((v) => JSON.stringify(v)),
  fc
    .tuple(nearly, fc.nat({ max: 40 }))
    .map(([v, n]) => JSON.stringify(v).slice(0, n)),
  fc.string()
);

describe("damaged storage", () => {
  it.each(KEYS)(
    "never throws, and still saves, with junk in %s",
    async (key) => {
      await fc.assert(
        fc.asyncProperty(damagedText, async (text) => {
          store.clear();
          store.set(key, text);
          await useEverything();
          expect(currentStreak()).toBeGreaterThanOrEqual(1);
          expect(getLocalProgress().sessionProgress.s?.completedAt).toBeTypeOf(
            "number"
          );
          expect(
            getLocalProgress().surahTadabbur["2"]?.ayah
          ).toBeGreaterThanOrEqual(5);
          expect(getLastRead()).toMatchObject({ ayah: 5, surah: 2 });
          expect(getEvents().at(-1)?.e.type).toBe("app_open");
          expect(loadTadabburDrafts(2)["2:1"]?.takeaway).toBe("t");
          expect(readSessionDraft("s").body).toBe("b");
          expect(SIZES.map((s) => s.key)).toContain(getSizeKey());
        }),
        { numRuns: 60 }
      );
    }
  );

  it("merges with an account's good progress without losing any of it", () => {
    const good: LocalProgress = {
      khatm: null,
      lastRead: { at: 5, ayah: 3, surah: 2 },
      sessionProgress: { s: { completedAt: 9, step: 2 } },
      surahTadabbur: { "2": { ayah: 7, updatedAt: 4 } },
      visits: ["2026-12-01", "2026-12-02"],
    };
    fc.assert(
      fc.property(
        fc.constantFrom(VISITS, SESSIONS, SURAHS, LAST_READ),
        damagedText,
        (key, text) => {
          store.clear();
          store.set(key, text);
          const merged = mergeProgress(getLocalProgress(), good);
          expect(merged.visits).toStrictEqual(
            expect.arrayContaining(good.visits)
          );
          expect(merged.sessionProgress.s?.step).toBeGreaterThanOrEqual(2);
          expect(merged.sessionProgress.s?.completedAt).toBeLessThanOrEqual(9);
          expect(merged.surahTadabbur["2"]?.ayah).toBeGreaterThanOrEqual(7);
          expect(merged.lastRead).not.toBeNull();
        }
      )
    );
  });
});

describe("one bad item", () => {
  it("leaves the good visit days", () => {
    put(VISITS, [DAY, null, 3, "zzz", "2026-13-40", "2026-02-31", {}]);
    expect(getLocalProgress().visits).toStrictEqual([DAY]);
  });

  it("leaves the good sessions, and a finished one stays finished", () => {
    put(SESSIONS, {
      a: { step: 2 },
      b: null,
      c: { step: 1.5 },
      d: { completedAt: 7, step: null },
      e: { completedAt: "x", step: 1 },
      f: [],
    });
    expect(getLocalProgress().sessionProgress).toStrictEqual({
      a: { step: 2 },
      d: { completedAt: 7, step: 0 },
      e: { step: 1 },
    });
  });

  it("leaves the good surahs, and a place without its time", () => {
    put(SURAHS, {
      "0": { ayah: 1, updatedAt: 1 },
      "2": { ayah: 9, updatedAt: 3 },
      "3": null,
      "4": { ayah: "x", updatedAt: 1 },
      "5": { ayah: 6, updatedAt: null },
      x: { ayah: 1, updatedAt: 1 },
    });
    expect(getLocalProgress().surahTadabbur).toStrictEqual({
      "2": { ayah: 9, updatedAt: 3 },
      "5": { ayah: 6, updatedAt: 0 },
    });
    expect(latestSurahTadabbur()).toStrictEqual({ ayah: 9, surah: 2 });
  });

  it("leaves the other circles joined, including on the next join", () => {
    put(CIRCLES, [
      { ...circle, updatedAt: 1e300 },
      null,
      { ...circle, code: "ghjkmn", updatedAt: { valueOf: 1, toString: 1 } },
    ]);
    expect(getJoinedCircles()).toStrictEqual([
      { ...circle, updatedAt: 0 },
      { ...circle, code: "ghjkmn", updatedAt: 0 },
    ]);
    joinCircle({ ...circle, code: "pqrstu" });
    expect(getJoinedCircles()).toHaveLength(3);
  });

  it("leaves the other sent reflections", async () => {
    put(CIRCLES, [circle]);
    put(REFLECTED, [{ toString: 1, valueOf: 1 }, `${circle.code}:${DAY}`]);
    const send = vi.fn<typeof sent>(sent);
    await recordCircleReflection(noon, send);
    expect(send).not.toHaveBeenCalled();
  });

  it("leaves the circle's surah when only its time is damaged", () => {
    put("mindfulverse.circleSurah.v1", {
      setAt: { toString: 1, valueOf: 1 },
      surah: 94,
    });
    expect(getCircleSurah()).toStrictEqual({ setAt: 0, surah: 94 });
  });

  it("leaves the other events", () => {
    const open = { e: { type: "app_open" }, t: 1 };
    put(EVENTS, [open, null, { t: 2 }, { e: { type: 3 }, t: 2 }]);
    track({ type: "followup_skipped" });
    expect(getEvents().map((s) => s.e.type)).toStrictEqual([
      "app_open",
      "followup_skipped",
    ]);
  });

  it("reads a Khatm plan with an impossible start day as none", () => {
    const plan = { createdAt: 1, id: "1", juz: {}, startDay: "2026-13-40" };
    expect(parseKhatm(plan)).toBeNull();
    expect(parseKhatm({ ...plan, startDay: "2026-02-31" })).toBeNull();
    expect(readKhatm()).toBeNull();
  });
});

describe("a draft that can't be read", () => {
  it("is kept beside the new one, not overwritten", () => {
    const tadabbur = '{"2:1":{"takeaway":"words I wro';
    const session = '{"body":"more wor';
    store.set(TADABBUR_DRAFT, tadabbur);
    store.set(SESSION_DRAFT, session);
    saveTadabburDraft(2, "2:1", { ...EMPTY_REFLECTION, takeaway: "new" });
    writeSessionDraft("s", { action: "", body: "new" });
    expect(store.get(`${TADABBUR_DRAFT}.unreadable`)).toBe(tadabbur);
    expect(store.get(`${SESSION_DRAFT}.unreadable`)).toBe(session);
    expect(loadTadabburDrafts(2)["2:1"]?.takeaway).toBe("new");
    expect(readSessionDraft("s").body).toBe("new");
  });
});

const day = fc
  .integer({ max: 20_000, min: 0 })
  .map((n) => new Date(n * 86_400_000).toISOString().slice(0, 10));
const time = fc.nat({ max: 4_000_000_000_000 });
const ayah = fc.integer({ max: 286, min: 1 });
const surah = fc.integer({ max: 114, min: 1 });
const plain = { noNullPrototype: true };

const progress: fc.Arbitrary<LocalProgress> = fc.record(
  {
    khatm: fc.constant(null),
    lastRead: fc.record({ at: time, ayah, surah }, plain),
    sessionProgress: fc.dictionary(
      fc.stringMatching(/^[a-z]{1,8}-[a-z]{1,8}$/u),
      fc.record(
        // -1 is what merging gives a session whose step was missing.
        { completedAt: time, step: fc.integer({ max: 9, min: -1 }) },
        { ...plain, requiredKeys: ["step"] }
      ),
      plain
    ),
    surahTadabbur: fc.dictionary(
      surah.map(String),
      fc.record({ ayah, updatedAt: time }, plain),
      plain
    ),
    visits: fc.uniqueArray(day, { maxLength: 366 }),
  },
  plain
);

describe("real data comes back exactly as saved", () => {
  it("for progress", () => {
    fc.assert(
      fc.property(progress, (p) => {
        store.clear();
        replaceLocalProgress(p);
        expect(getLocalProgress()).toStrictEqual(p);
      })
    );
  });

  it("for circles", () => {
    const circles = fc.uniqueArray(
      fc
        .record({
          code: fc.stringMatching(/^[a-hjkmnp-z2-9]{6}$/u),
          name: fc.stringMatching(/^[A-Za-z]{1,40}$/u),
          portion: fc.option(fc.tuple(ayah, fc.option(ayah))),
          surah,
          updatedAt: time,
        })
        .map(({ portion, ...c }): Circle => {
          const [verse, end] = portion ?? [null, null];
          return {
            ...c,
            verse,
            verseEnd:
              verse !== null && end !== null && end >= verse ? end : null,
          };
        }),
      { maxLength: 3, selector: (c) => c.code }
    );
    fc.assert(
      fc.property(circles, (list) => {
        store.clear();
        put(CIRCLES, list);
        expect(getJoinedCircles()).toStrictEqual(list);
      })
    );
  });

  it("for follow-ups", () => {
    const state: fc.Arbitrary<FollowUpState> = fc.record(
      {
        lastActedDay: fc.option(day.map((d) => new Date(d).toDateString())),
        skipped: fc.dictionary(fc.uuid(), time, plain),
      },
      plain
    );
    fc.assert(
      fc.property(state, (s) => {
        saveFollowUpState(s);
        expect(loadFollowUpState()).toStrictEqual(s);
      })
    );
  });

  it("for drafts", () => {
    const words = fc.string({ unit: "grapheme" });
    const draft: fc.Arbitrary<ReflectionDraft> = fc.record(
      {
        action: words,
        feelingNote: words,
        feelings: fc.uniqueArray(fc.constantFrom(...FEELINGS), {
          maxLength: 3,
        }),
        freeWrite: words,
        noFeeling: fc.constant(false),
        reminder: words,
        research: words,
        // Never blank, so the draft is always worth keeping.
        takeaway: words.map((w) => `t${w}`),
      },
      plain
    );
    fc.assert(
      fc.property(draft, words, (d, text) => {
        saveTadabburDraft(2, "2:255", d);
        expect(loadTadabburDrafts(2)).toStrictEqual({ "2:255": d });
        writeCheckinDraft(text);
        expect(readCheckinDraft()).toBe(text);
      })
    );
  });
});

describe("shapes earlier versions wrote", () => {
  it("still load: a single circle, without a last verse", () => {
    const { verseEnd: _, ...old } = circle;
    put(OLD_CIRCLE, old);
    expect(getJoinedCircles()).toStrictEqual([{ ...circle, verseEnd: null }]);
    expect(store.has(OLD_CIRCLE)).toBeFalsy();
  });

  it("still load: one sent reflection as plain text", async () => {
    put(CIRCLES, [circle]);
    store.set(REFLECTED, `${circle.code}:${DAY}`);
    const send = vi.fn<typeof sent>(sent);
    await recordCircleReflection(noon, send);
    expect(send).not.toHaveBeenCalled();
  });

  it("still load: the old Arabic-only and side by side views", () => {
    store.set("mindfulverse.readView.v1", "arabic");
    expect(getReadView()).toBe("reading");
    store.set("mindfulverse.readView.v1", "both");
    expect(getReadView()).toBe("translation");
    store.set("mindfulverse.readView.v1", "tafsir");
    expect(getReadView()).toBe("tafsir");
  });

  it("stay in the event log after their event was removed from the app", () => {
    const old = [
      { e: { amount: 3, type: "pay_intent" }, t: 1 },
      { e: { type: "dhikr_done" }, t: 2 },
    ];
    put(EVENTS, old);
    track({ type: "app_open" });
    expect((stored(EVENTS) as unknown[]).slice(0, 2)).toStrictEqual(old);
  });
});
