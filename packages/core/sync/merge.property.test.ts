// The promises merge.ts makes, checked on random data: the order devices sync
// in never matters, merging twice changes nothing, and a deleted entry never
// comes back. Small value ranges are deliberate, so ties happen often.
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { KHATM_DAYS, MANZIL_DAYS, mergeKhatm, parseKhatm } from "../khatm";
import type { KhatmPlan } from "../khatm";
import type { JournalEntry, JournalTombstone, LocalProgress } from "../types";
import {
  entryToRow,
  mergeJournal,
  mergeProgress,
  pruneTombstones,
  rowToEntry,
  TOMBSTONE_TTL_MS,
} from "./merge";
import type { RemoteJournalRow } from "./merge";

const small = fc.integer({ max: 4, min: 0 });
const key = fc.constantFrom("1", "2", "3");
/** Plain objects, like the ones JSON.parse gives. */
const plain = { noNullPrototype: true };
const marks = fc.dictionary(
  key,
  fc.record({ at: small, done: fc.boolean() }, plain),
  plain
);

// A plan's id and start day follow from when it was made, as in startPlan().
const khatm: fc.Arbitrary<KhatmPlan> = fc
  .record(
    {
      createdAt: fc.integer({ max: 2, min: 1 }),
      endedAt: small,
      week: fc.boolean(),
      juz: marks,
    },
    { ...plain, requiredKeys: ["createdAt", "juz", "week"] }
  )
  .map(
    ({ week, ...p }) =>
      parseKhatm({
        ...p,
        ...(week ? { days: MANZIL_DAYS } : {}),
        id: `${week ? "7d-" : ""}${p.createdAt}`,
        startDay: `2027-02-0${p.createdAt}`,
      }) as KhatmPlan
  );

const progress: fc.Arbitrary<LocalProgress> = fc.record(
  {
    khatm: fc.option(khatm),
    lastRead: fc.option(
      fc.record({ at: small, ayah: small, surah: small }, plain)
    ),
    sessionProgress: fc.dictionary(
      key,
      fc.record(
        { completedAt: small, step: small },
        { ...plain, requiredKeys: ["step"] }
      ),
      plain
    ),
    surahTadabbur: fc.dictionary(
      key,
      fc.record({ ayah: small, updatedAt: small }, plain),
      plain
    ),
    visits: fc
      .uniqueArray(fc.integer({ max: 9, min: 1 }))
      .map((days) => days.map((d) => `2026-12-0${d}`).sort()),
  },
  plain
);

describe("progress from several devices", () => {
  it("merges the same in any order", () => {
    fc.assert(
      fc.property(progress, progress, (a, b) => {
        expect(mergeProgress(a, b)).toStrictEqual(mergeProgress(b, a));
      })
    );
  });

  it("merges the same in any grouping", () => {
    fc.assert(
      fc.property(progress, progress, progress, (a, b, c) => {
        expect(mergeProgress(mergeProgress(a, b), c)).toStrictEqual(
          mergeProgress(a, mergeProgress(b, c))
        );
      })
    );
  });

  it("does not change when merged with itself", () => {
    fc.assert(
      fc.property(progress, (a) => {
        expect(mergeProgress(a, a)).toStrictEqual(a);
      })
    );
  });
});

describe("a Khatm plan", () => {
  it("merges the same in any order", () => {
    fc.assert(
      fc.property(fc.option(khatm), fc.option(khatm), (a, b) => {
        expect(mergeKhatm(a, b)).toStrictEqual(mergeKhatm(b, a));
      })
    );
  });

  it("is read safely whatever was stored", () => {
    fc.assert(
      fc.property(fc.jsonValue(), (raw) => {
        const plan = parseKhatm(raw);
        expect(
          plan === null || Object.keys(plan.juz).length <= KHATM_DAYS
        ).toBeTruthy();
      })
    );
  });

  it("survives being saved and read back", () => {
    fc.assert(
      fc.property(khatm, (plan) => {
        const text = JSON.stringify(plan);
        const saved: unknown = JSON.parse(text);
        // Only juz 1 to 30 and real days are generated, so nothing is dropped.
        expect(parseKhatm(saved)).toStrictEqual(plan);
      })
    );
  });
});

describe("journal entries", () => {
  it("survive the trip to the account and back", () => {
    const entry: fc.Arbitrary<JournalEntry> = fc
      .record({
        body: fc.string({ unit: "grapheme" }),
        createdAt: fc.nat(),
        id: fc.uuid(),
        prompt: fc.string({ unit: "grapheme" }),
        ref: fc.option(fc.string({ minLength: 1 })),
      })
      .map(({ ref, ...e }) => ({
        ...e,
        context: { kind: "tadabbur", ...(ref === null ? {} : { ref }) },
      }));
    fc.assert(
      fc.property(entry, (e) => {
        expect(
          rowToEntry({ ...entryToRow(e), deleted_at: null })
        ).toStrictEqual(e);
      })
    );
  });

  it("reach every device, and deleted ones never come back", () => {
    interface Device {
      entries: JournalEntry[];
      tombstones: JournalTombstone[];
    }
    const step = fc.record({
      device: fc.integer({ max: 2, min: 0 }),
      op: fc.constantFrom("write", "delete", "sync", "prune"),
      pick: fc.nat(),
    });
    fc.assert(
      fc.property(fc.array(step, { maxLength: 40 }), (steps) => {
        const server = new Map<string, RemoteJournalRow>();
        const devices: Device[] = [0, 1, 2].map(() => ({
          entries: [],
          tombstones: [],
        }));
        const written = new Set<string>();
        const deleted = new Set<string>();

        const sync = (d: Device): void => {
          const merged = mergeJournal(d.entries, d.tombstones, [
            ...server.values(),
          ]);
          d.entries = merged.entries;
          d.tombstones = merged.tombstones;
          for (const e of merged.toInsert) {
            expect(server.has(e.id)).toBeFalsy();
            server.set(e.id, { ...entryToRow(e), deleted_at: null });
          }
          for (const id of merged.toDelete) {
            server.set(id, { ...server.get(id)!, deleted_at: 1 });
          }
        };

        for (const { device, op, pick } of steps) {
          const d = devices[device];
          if (op === "write") {
            const id = `e${written.size}`;
            written.add(id);
            d.entries = [
              ...d.entries,
              { body: "b", createdAt: written.size, id, prompt: "p" },
            ];
          } else if (op === "delete" && d.entries.length > 0) {
            const { id } = d.entries[pick % d.entries.length];
            deleted.add(id);
            d.tombstones = [...d.tombstones, { deletedAt: 1, id }];
            d.entries = d.entries.filter((e) => e.id !== id);
          } else if (op === "sync") {
            sync(d);
          } else if (op === "prune") {
            // The engine only prunes at the end of a full pass.
            sync(d);
            d.tombstones = pruneTombstones(d.tombstones, [...server.values()], {
              fullPull: true,
              now: TOMBSTONE_TTL_MS + 2,
            });
          }
        }
        for (const d of [...devices, ...devices]) {
          sync(d);
        }

        const alive = [...written].filter((id) => !deleted.has(id)).sort();
        for (const d of devices) {
          expect(d.entries.map((e) => e.id).sort()).toStrictEqual(alive);
        }
      })
    );
  });
});
