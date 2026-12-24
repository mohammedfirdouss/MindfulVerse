// "I've read this week's verses" against a real (in-memory) Postgres: one tick
// per phone, only members counted, and a new portion starting from nothing.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { openTestDatabase } from "./test-database.mjs";

const OWNER = "00000000-0000-4000-8000-00000000000a";
const PHONE_1 = "00000000-0000-4000-8000-000000000001";
const PHONE_2 = "00000000-0000-4000-8000-000000000002";
const PHONE_3 = "00000000-0000-4000-8000-000000000003";
const OUTSIDER = "00000000-0000-4000-8000-000000000009";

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

const count = (install = PHONE_1, code = "aaaaaa") =>
  asApp("SELECT * FROM circle_read_count($1, $2)", [code, install]);

/** Ticks (or unticks) verses 1 to 10 of Al-Mulk, the portion it starts on. */
const mark = (install, read = true, portion = [67, 1, 10]) =>
  asApp("SELECT * FROM circle_mark_read('aaaaaa', $1, $2, $3, $4, $5)", [
    install,
    ...portion,
    read,
  ]);

const owner = (sql) =>
  db.transaction(async (tx) => {
    await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [
      OWNER,
    ]);
    await tx.exec("SET LOCAL ROLE authenticated");
    await tx.query(sql);
  });

describe("circle reads", () => {
  beforeAll(async () => {
    db = await openTestDatabase();
    await db.query('INSERT INTO neon_auth."user" VALUES ($1)', [OWNER]);
  }, 60_000);

  beforeEach(async () => {
    await db.exec(`
      DELETE FROM circles;
      INSERT INTO circles (code, name, surah, verse, verse_end, owner_id)
        VALUES ('aaaaaa', 'Friends', 67, 1, 10, '${OWNER}'),
               ('cccccc', 'Whole', 36, NULL, NULL, '${OWNER}');
      INSERT INTO circle_members (install_id, circle_code) VALUES
        ('${PHONE_1}', 'aaaaaa'), ('${PHONE_2}', 'aaaaaa'), ('${PHONE_3}', 'aaaaaa');
    `);
  });

  afterAll(() => db.close());

  it("starts at none, for the portion the circle is on", async () => {
    await expect(count()).resolves.toStrictEqual([
      { mine: false, read_count: 0, surah: 67, verse: 1, verse_end: 10 },
    ]);
  });

  it("counts each phone once, however often it ticks", async () => {
    await mark(PHONE_1);
    await mark(PHONE_1);
    const [after] = await mark(PHONE_2);
    expect(after).toMatchObject({ mine: true, read_count: 2 });
    await expect(count(PHONE_3)).resolves.toMatchObject([
      { mine: false, read_count: 2 },
    ]);
  });

  it("takes a tick back when unticked", async () => {
    await mark(PHONE_1);
    await mark(PHONE_2);
    await expect(mark(PHONE_1, false)).resolves.toMatchObject([
      { mine: false, read_count: 1 },
    ]);
  });

  it("ignores a tick for verses the circle has moved on from", async () => {
    await expect(mark(PHONE_1, true, [67, 11, 14])).resolves.toMatchObject([
      { mine: false, read_count: 0 },
    ]);
    await expect(mark(PHONE_1, true, [67, 1, null])).resolves.toMatchObject([
      { read_count: 0 },
    ]);
  });

  it("starts again when the owner moves to the next passage", async () => {
    await mark(PHONE_1);
    await mark(PHONE_2);
    await owner(
      "UPDATE circles SET verse = 11, verse_end = 14 WHERE code = 'aaaaaa'"
    );
    await expect(count()).resolves.toStrictEqual([
      { mine: false, read_count: 0, surah: 67, verse: 11, verse_end: 14 },
    ]);
  });

  it("keeps ticks through a rename or the same verses saved again", async () => {
    await mark(PHONE_1);
    await owner(
      "UPDATE circles SET name = 'Renamed', verse = 1, verse_end = 10 WHERE code = 'aaaaaa'"
    );
    await expect(count()).resolves.toMatchObject([{ read_count: 1 }]);
  });

  it("counts a tick from a phone that wasn't counted yet as a member too", async () => {
    await mark(OUTSIDER);
    await expect(
      asApp("SELECT * FROM circle_member_count('aaaaaa')")
    ).resolves.toStrictEqual([{ circle_member_count: 4 }]);
    await expect(count(OUTSIDER)).resolves.toMatchObject([
      { mine: true, read_count: 1 },
    ]);
  });

  it("drops a phone's tick when it leaves", async () => {
    await mark(PHONE_1);
    await asApp("SELECT circle_leave('aaaaaa', $1)", [PHONE_1]);
    await expect(count()).resolves.toMatchObject([
      { mine: false, read_count: 0 },
    ]);
    const { rows } = await db.query("SELECT * FROM circle_reads");
    expect(rows).toStrictEqual([]);
  });

  it("only counts members seen in the last 30 days", async () => {
    await mark(PHONE_1);
    await mark(PHONE_2);
    await db.exec(
      `UPDATE circle_members SET last_seen = current_date - 30 WHERE install_id = '${PHONE_2}'`
    );
    await expect(count(PHONE_2)).resolves.toMatchObject([
      { mine: false, read_count: 1 },
    ]);
  });

  it("can't be ticked in a whole-surah circle", async () => {
    const rows = await asApp(
      "SELECT * FROM circle_mark_read('cccccc', $1, 36, NULL, NULL, true)",
      [PHONE_1]
    );
    expect(rows).toStrictEqual([
      { mine: false, read_count: 0, surah: 36, verse: null, verse_end: null },
    ]);
  });

  it("says nothing for a code that isn't a circle", async () => {
    await expect(count(PHONE_1, "zzzzzz")).resolves.toStrictEqual([]);
  });

  it("goes with the circle when it is deleted", async () => {
    await mark(PHONE_1);
    await owner("DELETE FROM circles WHERE code = 'aaaaaa'");
    const { rows } = await db.query("SELECT * FROM circle_reads");
    expect(rows).toStrictEqual([]);
  });
});
