// Khatm circles against a real (in-memory) Postgres: a juz a day, counted per
// juz with nothing below 2 shown, a finished line, and surah circles and the
// weekly tick left exactly as they were.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { openTestDatabase } from "./test-database.mjs";

const OWNER = "00000000-0000-4000-8000-00000000000a";
const PHONE_1 = "00000000-0000-4000-8000-000000000001";
const PHONE_2 = "00000000-0000-4000-8000-000000000002";
const PHONE_3 = "00000000-0000-4000-8000-000000000003";
const OUTSIDER = "00000000-0000-4000-8000-000000000009";
const JUZ = 30;

let db;

/** Runs as someone signed out, the way the apps call these. */
async function asApp(sql, params = []) {
  let rows;
  await db.transaction(async (tx) => {
    await tx.exec("SET LOCAL ROLE anonymous");
    ({ rows } = await tx.query(sql, params));
  });
  return rows;
}

/** Runs as the circles' owner, signed in. */
async function asOwner(sql) {
  let rows;
  await db.transaction(async (tx) => {
    await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [
      OWNER,
    ]);
    await tx.exec("SET LOCAL ROLE authenticated");
    ({ rows } = await tx.query(sql));
  });
  return rows;
}

const counts = (install = PHONE_1, code = "kkkkkk") =>
  asApp("SELECT * FROM circle_juz_counts($1, $2)", [code, install]);

const markJuz = (install, juz, read = true, code = "kkkkkk") =>
  asApp("SELECT * FROM circle_mark_juz($1, $2, $3, $4)", [
    code,
    install,
    juz,
    read,
  ]);

/** 30 zeros, with `at` (juz number to value) filled in. */
function thirty(at = {}, fill = 0) {
  return Array.from({ length: JUZ }, (_, i) => at[i + 1] ?? fill);
}

/** Ticks every juz from one phone. */
async function finishAll(install) {
  for (let juz = 1; juz <= JUZ; juz += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one phone, in order
    await markJuz(install, juz);
  }
}

describe("khatm circles", () => {
  beforeAll(async () => {
    db = await openTestDatabase();
    await db.query('INSERT INTO neon_auth."user" VALUES ($1)', [OWNER]);
  }, 60_000);

  beforeEach(async () => {
    await db.exec(`
      DELETE FROM circles;
      INSERT INTO circles (code, name, plan, start_day, owner_id)
        VALUES ('kkkkkk', 'Ramadan', 'khatm30', '2027-02-08', '${OWNER}');
      INSERT INTO circles (code, name, surah, verse, verse_end, owner_id)
        VALUES ('aaaaaa', 'Friends', 67, 1, 10, '${OWNER}');
      INSERT INTO circle_members (install_id, circle_code) VALUES
        ('${PHONE_1}', 'kkkkkk'), ('${PHONE_2}', 'kkkkkk'), ('${PHONE_3}', 'kkkkkk'),
        ('${PHONE_1}', 'aaaaaa'), ('${PHONE_2}', 'aaaaaa');
    `);
  });

  afterAll(() => db.close());

  describe("the circle itself", () => {
    it("is shown by its link with its plan and start day", async () => {
      await expect(
        asApp("SELECT * FROM get_circle('kkkkkk')")
      ).resolves.toStrictEqual([
        {
          code: "kkkkkk",
          name: "Ramadan",
          plan: "khatm30",
          start_day: new Date("2027-02-08T00:00:00Z"),
          surah: null,
          updated_at: expect.any(Date),
          verse: null,
          verse_end: null,
        },
      ]);
    });

    it("can be started by a signed-in owner", async () => {
      await expect(
        asOwner(`INSERT INTO circles (code, name, plan, start_day)
                 VALUES ('bbbbbb', 'New', 'khatm30', '2027-02-07') RETURNING code`)
      ).resolves.toStrictEqual([{ code: "bbbbbb" }]);
    });

    it("has no surah history", async () => {
      await expect(
        asApp("SELECT * FROM circle_history('kkkkkk')")
      ).resolves.toStrictEqual([]);
    });

    it.each([
      ["no start day", "(code, name, plan) VALUES ('bbbbbb', 'x', 'khatm30')"],
      [
        "a surah as well",
        "(code, name, plan, start_day, surah) VALUES ('bbbbbb', 'x', 'khatm30', '2027-02-08', 2)",
      ],
      [
        "verses as well",
        "(code, name, plan, start_day, verse) VALUES ('bbbbbb', 'x', 'khatm30', '2027-02-08', 2)",
      ],
      [
        "another plan",
        "(code, name, plan, start_day) VALUES ('bbbbbb', 'x', 'khatm7', '2027-02-08')",
      ],
      [
        "a start day far off",
        "(code, name, plan, start_day) VALUES ('bbbbbb', 'x', 'khatm30', '3027-02-08')",
      ],
      ["no surah and no plan", "(code, name) VALUES ('bbbbbb', 'x')"],
      [
        "a start day on a surah circle",
        "(code, name, surah, start_day) VALUES ('bbbbbb', 'x', 2, '2027-02-08')",
      ],
    ])("is refused with %s", async (_, values) => {
      await expect(asOwner(`INSERT INTO circles ${values}`)).rejects.toThrow(
        /check constraint/u
      );
    });

    it("lets the owner rename it or move its start day", async () => {
      await asOwner(
        "UPDATE circles SET name = 'Renamed', start_day = '2027-02-09' WHERE code = 'kkkkkk'"
      );
      await expect(
        asApp("SELECT name, start_day FROM get_circle('kkkkkk')")
      ).resolves.toStrictEqual([
        { name: "Renamed", start_day: new Date("2027-02-09T00:00:00Z") },
      ]);
    });

    it("never turns into the other kind", async () => {
      await expect(
        asOwner(
          "UPDATE circles SET plan = NULL, surah = 2, start_day = NULL WHERE code = 'kkkkkk'"
        )
      ).rejects.toThrow("circle plan cannot change");
      await expect(
        asOwner(
          "UPDATE circles SET plan = 'khatm30', surah = NULL, verse = NULL, verse_end = NULL, start_day = '2027-02-08' WHERE code = 'aaaaaa'"
        )
      ).rejects.toThrow("circle plan cannot change");
    });
  });

  describe("juz counts", () => {
    it("start at none", async () => {
      await expect(counts()).resolves.toStrictEqual([
        { counts: thirty(), finished: 0, mine: thirty({}, false) },
      ]);
    });

    it("hide a juz only one phone has read, but show it as mine", async () => {
      const [row] = await markJuz(PHONE_1, 4);
      expect(row.counts).toStrictEqual(thirty());
      expect(row.mine).toStrictEqual(thirty({ 4: true }, false));
      const [other] = await counts(PHONE_2);
      expect(other.mine).toStrictEqual(thirty({}, false));
    });

    it("show a juz once two have read it, each phone once", async () => {
      await markJuz(PHONE_1, 4);
      await markJuz(PHONE_1, 4);
      const [row] = await markJuz(PHONE_2, 4);
      expect(row.counts).toStrictEqual(thirty({ 4: 2 }));
      await markJuz(PHONE_3, 4);
      const [three] = await counts(PHONE_3);
      expect(three.counts).toStrictEqual(thirty({ 4: 3 }));
      expect(three.mine).toStrictEqual(thirty({ 4: true }, false));
    });

    it("take a tick back when unticked", async () => {
      await markJuz(PHONE_1, 4);
      await markJuz(PHONE_2, 4);
      await markJuz(PHONE_3, 4);
      const [row] = await markJuz(PHONE_1, 4, false);
      expect(row.counts).toStrictEqual(thirty({ 4: 2 }));
      expect(row.mine).toStrictEqual(thirty({}, false));
    });

    it("open every juz at any time, so a missed day waits", async () => {
      await markJuz(PHONE_1, 30);
      await markJuz(PHONE_2, 30);
      await markJuz(PHONE_1, 1);
      await markJuz(PHONE_2, 1);
      const [row] = await counts();
      expect(row.counts).toStrictEqual(thirty({ 1: 2, 30: 2 }));
    });

    it("count a tick from a phone that wasn't a member yet as a member too", async () => {
      await markJuz(OUTSIDER, 2);
      await expect(
        asApp("SELECT * FROM circle_member_count('kkkkkk')")
      ).resolves.toStrictEqual([{ circle_member_count: 4 }]);
    });

    it("say the phone is still here when it ticks", async () => {
      await db.exec(
        `UPDATE circle_members SET last_seen = current_date - 40 WHERE install_id = '${PHONE_2}'`
      );
      await markJuz(PHONE_2, 5);
      const { rows } = await db.query(
        `SELECT last_seen = current_date AS today FROM circle_members
         WHERE install_id = $1 AND circle_code = 'kkkkkk'`,
        [PHONE_2]
      );
      expect(rows).toStrictEqual([{ today: true }]);
    });

    it("only count members seen in the last 30 days", async () => {
      await markJuz(PHONE_1, 7);
      await markJuz(PHONE_2, 7);
      await db.exec(
        `UPDATE circle_members SET last_seen = current_date - 30 WHERE install_id = '${PHONE_2}'`
      );
      const [row] = await counts(PHONE_2);
      expect(row.counts).toStrictEqual(thirty());
      expect(row.mine).toStrictEqual(thirty({ 7: true }, false));
    });

    it.each([
      ["juz 0", 0, true],
      ["juz 31", 31, true],
      ["juz -1", -1, true],
      ["no juz", null, true],
      ["no tick or untick", 4, null],
    ])("change nothing for %s", async (_, juz, read) => {
      const [row] = await markJuz(PHONE_1, juz, read);
      expect(row.mine).toStrictEqual(thirty({}, false));
      const { rows } = await db.query("SELECT * FROM circle_reads");
      expect(rows).toStrictEqual([]);
    });

    it("change nothing without an install", async () => {
      await markJuz(null, 4);
      const { rows } = await db.query("SELECT * FROM circle_reads");
      expect(rows).toStrictEqual([]);
    });
  });

  describe("finishing", () => {
    it("is hidden while one phone has finished", async () => {
      await finishAll(PHONE_1);
      const [row] = await counts();
      expect(row.finished).toBe(0);
      expect(row.mine).toStrictEqual(thirty({}, true));
    });

    it("shows once two have read all 30", async () => {
      await finishAll(PHONE_1);
      await finishAll(PHONE_2);
      await markJuz(PHONE_3, 1);
      const [row] = await counts();
      expect(row.finished).toBe(2);
      expect(row.counts).toStrictEqual(thirty({ 1: 3 }, 2));
    });

    it("drops a phone that unticks a juz", async () => {
      await finishAll(PHONE_1);
      await finishAll(PHONE_2);
      const [row] = await markJuz(PHONE_2, 12, false);
      expect(row.finished).toBe(0);
    });
  });

  describe("other circles", () => {
    it("have no juz counts, and a code that isn't a circle says nothing", async () => {
      await expect(counts(PHONE_1, "aaaaaa")).resolves.toStrictEqual([]);
      await expect(counts(PHONE_1, "zzzzzz")).resolves.toStrictEqual([]);
    });

    it("can't take a juz tick", async () => {
      await expect(markJuz(PHONE_1, 4, true, "aaaaaa")).resolves.toStrictEqual(
        []
      );
      await expect(markJuz(PHONE_1, 4, true, "zzzzzz")).resolves.toStrictEqual(
        []
      );
      const { rows } = await db.query("SELECT * FROM circle_reads");
      expect(rows).toStrictEqual([]);
    });

    it("keep the weekly tick, which a khatm circle can't take", async () => {
      const week = await asApp(
        "SELECT * FROM circle_mark_read('aaaaaa', $1, 67, 1, 10, true)",
        [PHONE_1]
      );
      expect(week).toStrictEqual([
        { mine: true, read_count: 1, surah: 67, verse: 1, verse_end: 10 },
      ]);
      const khatm = await asApp(
        "SELECT * FROM circle_mark_read('kkkkkk', $1, NULL, NULL, NULL, true)",
        [PHONE_1]
      );
      expect(khatm).toStrictEqual([
        {
          mine: false,
          read_count: 0,
          surah: null,
          verse: null,
          verse_end: null,
        },
      ]);
      const { rows } = await db.query(
        "SELECT circle_code, part FROM circle_reads"
      );
      expect(rows).toStrictEqual([{ circle_code: "aaaaaa", part: 0 }]);
    });

    it("keep their surah history and new portions as before", async () => {
      await asApp(
        "SELECT * FROM circle_mark_read('aaaaaa', $1, 67, 1, 10, true)",
        [PHONE_1]
      );
      await asOwner(
        "UPDATE circles SET verse = 11, verse_end = 14 WHERE code = 'aaaaaa'"
      );
      await expect(
        asApp("SELECT * FROM circle_read_count('aaaaaa', $1)", [PHONE_1])
      ).resolves.toStrictEqual([
        { mine: false, read_count: 0, surah: 67, verse: 11, verse_end: 14 },
      ]);
      await asOwner("UPDATE circles SET surah = 36 WHERE code = 'aaaaaa'");
      const history = await asApp(
        "SELECT surah, ended_at IS NULL AS open FROM circle_history('aaaaaa')"
      );
      expect(history).toStrictEqual([
        { open: false, surah: 67 },
        { open: true, surah: 36 },
      ]);
      await expect(
        asApp("SELECT * FROM get_circle('aaaaaa')")
      ).resolves.toStrictEqual([
        {
          code: "aaaaaa",
          name: "Friends",
          plan: null,
          start_day: null,
          surah: 36,
          updated_at: expect.any(Date),
          verse: 11,
          verse_end: 14,
        },
      ]);
    });
  });

  describe("juz ticks and the weekly reset", () => {
    it("stay when the circle is renamed", async () => {
      await markJuz(PHONE_1, 3);
      await asOwner("UPDATE circles SET name = 'New' WHERE code = 'kkkkkk'");
      const [row] = await counts();
      expect(row.mine).toStrictEqual(thirty({ 3: true }, false));
    });

    it("stay apart from a weekly tick in the same table", async () => {
      // Written straight in, since no function puts a part 0 on a khatm
      // circle: the reset trigger and the weekly count still leave juz alone.
      await markJuz(PHONE_1, 3);
      await markJuz(PHONE_2, 3);
      await db.exec(
        `INSERT INTO circle_reads (install_id, circle_code, part)
         VALUES ('${PHONE_1}', 'kkkkkk', 0)`
      );
      await asOwner(
        "UPDATE circles SET start_day = '2027-02-07' WHERE code = 'kkkkkk'"
      );
      const [row] = await counts();
      expect(row.counts).toStrictEqual(thirty({ 3: 2 }));
      await expect(
        asApp("SELECT read_count FROM circle_read_count('kkkkkk', $1)", [
          PHONE_1,
        ])
      ).resolves.toStrictEqual([{ read_count: 1 }]);
    });

    it("are not counted as the weekly read in a surah circle", async () => {
      // A juz row under a surah circle can only be written by hand.
      await db.exec(
        `INSERT INTO circle_reads (install_id, circle_code, part)
         VALUES ('${PHONE_1}', 'aaaaaa', 4), ('${PHONE_2}', 'aaaaaa', 4)`
      );
      await expect(
        asApp("SELECT read_count FROM circle_read_count('aaaaaa', $1)", [
          PHONE_1,
        ])
      ).resolves.toStrictEqual([{ read_count: 0 }]);
      await asOwner(
        "UPDATE circles SET verse = 11, verse_end = 14 WHERE code = 'aaaaaa'"
      );
      const { rows } = await db.query(
        "SELECT count(*)::int AS n FROM circle_reads WHERE circle_code = 'aaaaaa'"
      );
      expect(rows).toStrictEqual([{ n: 2 }]);
    });

    it("go when the phone leaves", async () => {
      await markJuz(PHONE_1, 3);
      await markJuz(PHONE_1, 4);
      await asApp("SELECT circle_leave('kkkkkk', $1)", [PHONE_1]);
      const { rows } = await db.query("SELECT * FROM circle_reads");
      expect(rows).toStrictEqual([]);
    });

    it("go with the circle when it is deleted", async () => {
      await markJuz(PHONE_1, 3);
      await asOwner("DELETE FROM circles WHERE code = 'kkkkkk'");
      const { rows } = await db.query("SELECT * FROM circle_reads");
      expect(rows).toStrictEqual([]);
    });
  });
});
