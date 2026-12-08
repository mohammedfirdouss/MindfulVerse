// Runs every migration in an in-memory Postgres, then copies and restores it.
// A migration that the backup can't handle fails here.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { countRows, pack, readCopy, readerSql, unpack } from "./copy";
import type { Copy } from "./copy";
import { restore } from "./restore";
import saveCopyFunction, { saveCopy } from "./save-copy";

const FOLDER = path.join(import.meta.dirname, "..", "migrations");
const FILES = readdirSync(FOLDER)
  .filter((f) => f.endsWith(".sql"))
  .sort();

// The parts of a Neon project that our tables and the backup touch.
const HOST = `
  CREATE ROLE anonymous;
  CREATE ROLE authenticated;
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
  CREATE SCHEMA neon_auth;
  CREATE TABLE neon_auth."user" (id UUID PRIMARY KEY, email TEXT, "createdAt" TIMESTAMPTZ);
  CREATE TABLE neon_auth.account (id UUID PRIMARY KEY, "userId" UUID REFERENCES neon_auth."user",
    password TEXT, "accessToken" TEXT, "refreshToken" TEXT, "idToken" TEXT);
  CREATE TABLE neon_auth.organization (id UUID);
  CREATE TABLE neon_auth.member (id UUID);
  CREATE TABLE neon_auth.invitation (id UUID);
  CREATE TABLE neon_auth.session (token TEXT);
  CREATE TABLE neon_auth.verification (value TEXT);
  CREATE TABLE neon_auth.jwks ("privateKey" TEXT);
  CREATE TABLE neon_auth.project_config (id UUID);
  CREATE SCHEMA system;
  CREATE TABLE system.migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now());
`;

const AMINA = "00000000-0000-4000-8000-00000000000a";
const BODY = 'ٱلْحَمْدُ لِلَّهِ\ttab\nline\r\n\\N \\. "quote" \u2028 🌙 ';
const KHATM = '{"n": 12345678901234567890.5, "t": "سورة\\n"}';

async function project(id: string): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(HOST);
  for (const file of FILES) {
    // oxlint-disable-next-line no-await-in-loop -- migrations run in order
    await db.exec(readFileSync(path.join(FOLDER, file), "utf-8"));
    // oxlint-disable-next-line no-await-in-loop
    await db.query("INSERT INTO system.migrations VALUES ($1)", [file]);
  }
  await db.query("SELECT set_config('neon.project_id', $1, false)", [id]);
  return db;
}

async function addPeople(db: PGlite): Promise<void> {
  await db.exec(`
    INSERT INTO neon_auth."user" VALUES ('${AMINA}', 'amina@example.com', '2026-01-02 03:04:05.123456+00');
    INSERT INTO neon_auth.account VALUES (gen_random_uuid(), '${AMINA}', 'salt:hash', 'secret-1', 'secret-2', 'secret-3');
    INSERT INTO neon_auth.session VALUES ('secret-4');
    INSERT INTO neon_auth.verification VALUES ('secret-5');
    INSERT INTO neon_auth.jwks VALUES ('secret-6');
    INSERT INTO circles (code, name, surah, owner_id) VALUES ('aaaaaa', 'Friends', 67, '${AMINA}');
  `);
  await db.query(
    "INSERT INTO progress (user_id, khatm, updated_at) VALUES ($1, $2::text::jsonb, '2026-01-02 03:04:05.000001+00')",
    [AMINA, KHATM]
  );
  await db.query(
    "INSERT INTO journal_entries (id, user_id, body, created_at) VALUES (gen_random_uuid(), $1, $2, 9007199254740993), (gen_random_uuid(), $1, '', 1)",
    [AMINA, BODY]
  );
}

const asReader = async (db: PGlite): Promise<void> => {
  await db.exec(readerSql("x"));
  await db.exec("SET ROLE backup_reader");
};

describe("hourly backup", () => {
  let source: PGlite;
  let other: PGlite;

  beforeEach(async () => {
    vi.spyOn(console, "log").mockReturnValue();
    vi.spyOn(console, "error").mockReturnValue();
    source = await project("live");
    other = await project("new");
    await addPeople(source);
  }, 60_000);

  afterEach(async () => {
    vi.restoreAllMocks();
    await source.close();
    await other.close();
  });

  it("copies people, all our tables and nothing secret", async () => {
    await asReader(source);
    const copy = await readCopy(source);
    const { rows } = await source.query<{ name: string }>(
      "SELECT schemaname || '.' || tablename AS name FROM pg_tables WHERE schemaname IN ('public', 'system')"
    );
    const names = copy.tables.map((t) => t.name);
    expect(names).toStrictEqual(
      expect.arrayContaining([
        'neon_auth."user"',
        "neon_auth.account",
        ...rows.map((r) => r.name),
      ])
    );
    expect(countRows(copy)).toMatchObject({
      'neon_auth."user"': 1,
      "public.journal_entries": 2,
      "system.migrations": FILES.length,
    });
    expect(JSON.stringify(copy)).toContain("salt:hash");
    expect(JSON.stringify(copy)).not.toContain("secret-");
    expect(copy.notCopied).toStrictEqual([]);
  });

  it("gives the reading role no way to write", async () => {
    await asReader(source);
    await source.exec("SET default_transaction_read_only = off");
    for (const sql of [
      "DELETE FROM journal_entries",
      "UPDATE progress SET visits = '[]'",
      `UPDATE neon_auth."user" SET email = 'x'`,
      "INSERT INTO system.migrations VALUES ('x')",
      "SELECT * FROM neon_auth.session",
      "SELECT circle_leave('aaaaaa', gen_random_uuid())",
      "CREATE TABLE public.mine ()",
    ]) {
      // oxlint-disable-next-line no-await-in-loop
      await expect(source.query(sql)).rejects.toThrow(/permission denied/u);
    }
  });

  it("copies a table that a later migration adds", async () => {
    await source.exec(readerSql("x"));
    await source.exec(
      "CREATE TABLE later (note TEXT); ALTER TABLE later ENABLE ROW LEVEL SECURITY; INSERT INTO later VALUES ('hi')"
    );
    await source.exec("SET ROLE backup_reader");
    expect(countRows(await readCopy(source))).toMatchObject({
      "public.later": 1,
    });
  });

  it.each([
    [
      "a table it can't read",
      "CREATE SCHEMA more; CREATE TABLE more.t (a INT)",
      "can't read more.t (42501)",
    ],
    [
      "hidden rows",
      "ALTER ROLE backup_reader NOBYPASSRLS",
      "can't read public.active_days (42501)",
    ],
    [
      "a counter",
      "CREATE TABLE numbered (id SERIAL)",
      "public.numbered_id_seq is a counter, which isn't copied yet",
    ],
    [
      "a role that can write",
      "GRANT DELETE ON circles TO backup_reader",
      "the reading role can change public.circles",
    ],
  ])("fails on %s", async (_, change, message) => {
    await source.exec(readerSql("x"));
    await source.exec(change);
    await source.exec("SET ROLE backup_reader");
    await expect(readCopy(source)).rejects.toThrow(message);
  });

  it("names a new Neon Auth table without stopping", async () => {
    await source.exec("CREATE TABLE neon_auth.passkey (id INT)");
    await asReader(source);
    const { notCopied } = await readCopy(source);
    expect(notCopied).toStrictEqual(["neon_auth.passkey"]);
  });

  describe(restore, () => {
    let copy: Copy;

    beforeEach(async () => {
      await asReader(source);
      copy = unpack(pack(await readCopy(source)));
    });

    it("puts every value back exactly", async () => {
      await expect(restore(other, copy)).resolves.toStrictEqual(
        countRows(copy)
      );
      const { rows } = await other.query(
        `SELECT body, created_at::text AS at, deleted_at, khatm::text AS khatm, p.updated_at::timestamptz(6)::text LIKE '%.000001%' AS micro
         FROM journal_entries j JOIN progress p USING (user_id) WHERE body <> ''`
      );
      expect(rows).toStrictEqual([
        {
          at: "9007199254740993",
          body: BODY,
          deleted_at: null,
          khatm: KHATM,
          micro: true,
        },
      ]);
      const { rows: off } = await other.query(
        "SELECT tgname FROM pg_trigger WHERE tgenabled = 'D'"
      );
      expect(off).toStrictEqual([]);
    });

    it("refuses the project it came from, even when empty", async () => {
      await other.exec("SET neon.project_id = 'live'");
      await expect(restore(other, copy)).rejects.toThrow("came from");
    });

    it("refuses a project that has people", async () => {
      await other.exec(
        `INSERT INTO neon_auth."user" VALUES ('${AMINA}', 'someone@example.com')`
      );
      await expect(restore(other, copy)).rejects.toThrow("already has rows");
    });

    it("refuses other migrations", async () => {
      await other.exec("INSERT INTO system.migrations VALUES ('newer.sql')");
      await expect(restore(other, copy)).rejects.toThrow("newer.sql");
    });

    it("restores nothing when one value doesn't fit", async () => {
      const entries = copy.tables.find(
        (t) => t.name === "public.surah_feelings"
      )!;
      entries.rows.push(entries.columns.map(() => "private words"));
      await expect(restore(other, copy)).rejects.toThrow(
        /^nothing was restored, loading public\.surah_feelings: \w{5}$/u
      );
      const { rows } = await other.query('SELECT id FROM neon_auth."user"');
      expect(rows).toStrictEqual([]);
    });
  });

  describe(saveCopy, () => {
    const ages = async () => {
      const { rows } = await other.query<{ age: number }>(
        "SELECT round(extract(epoch FROM date_trunc('hour', now(), 'UTC') - hour) / 3600)::int AS age FROM copies ORDER BY hour DESC"
      );
      return rows.map((r) => r.age);
    };
    const addOld = (hours: number) =>
      other.query(
        "INSERT INTO copies SELECT date_trunc('hour', now(), 'UTC') - $1::int * interval '1 hour', now(), '{}', '[]', ''",
        [hours]
      );

    it("keeps one copy an hour and deletes the oldest", async () => {
      await asReader(source);
      const read = vi.fn(() => readCopy(source));
      await expect(saveCopy(other, read)).resolves.toMatchObject({
        journalEntries: 2,
        people: 1,
        saved: 1,
      });
      await addOld(1);
      await addOld(33 * 24);
      await addOld(34 * 24);
      await addOld(40 * 24);
      await expect(saveCopy(other, read)).resolves.toStrictEqual({ saved: 0 });
      expect(read).toHaveBeenCalledOnce();
      await expect(ages()).resolves.toStrictEqual([0, 1, 33 * 24]);
    });

    it("keeps every hour for 3 days, then the first of each day", async () => {
      await asReader(source);
      const read = () => readCopy(source);
      await saveCopy(other, read);
      await other.query(
        "INSERT INTO copies SELECT date_trunc('hour', now(), 'UTC') - n * interval '1 hour', now(), '{}', '[]', '' FROM generate_series(1, 40 * 24) n"
      );
      await saveCopy(other, read);
      const { rows } = await other.query(`
        SELECT count(*) FILTER (WHERE hour > now() - interval '3 days')::int AS recent,
          count(*) FILTER (WHERE hour <= now() - interval '3 days'
            AND hour <> date_trunc('day', hour, 'UTC'))::int AS extra,
          count(DISTINCT date_trunc('day', hour, 'UTC'))::int AS days,
          bool_and(hour > now() - interval '34 days') AS young
        FROM copies`);
      expect(rows).toStrictEqual([
        { days: 34, extra: 0, recent: 72, young: true },
      ]);
    });

    it("still deletes old copies, and no others, when the source fails", async () => {
      const fail = () => Promise.reject(new Error("down"));
      await expect(saveCopy(other, fail)).rejects.toThrow("down");
      await addOld(24);
      await addOld(34 * 24);
      await expect(saveCopy(other, fail)).rejects.toThrow("down");
      await expect(ages()).resolves.toStrictEqual([24]);
    });
  });
});

describe("the function", () => {
  const call = (type: string, header?: string) =>
    saveCopyFunction.fetch(
      new Request("https://fn.example/", {
        body: JSON.stringify({
          data: {
            bucket_name: "b",
            object_key: "k",
            scheduled_at: "2026-12-08T01:00:00Z",
          },
          invocation_id: "run-1",
          trigger: { id: "t", name: "hourly", type },
          version: 1,
        }),
        headers: header ? { "x-neon-trigger-invocation-id": header } : {},
        method: "POST",
      })
    );

  it("accepts only the schedule", async () => {
    vi.spyOn(console, "error").mockReturnValue();
    const replies = await Promise.all([
      call("schedule"),
      call("schedule", "run-2"),
      call("storage_object_created", "run-1"),
      saveCopyFunction.fetch(new Request("https://fn.example/")),
      // Gets past the check, then has no database here.
      call("schedule", "run-1"),
    ]);
    expect(replies.map((r) => r.status)).toStrictEqual([
      401, 401, 401, 401, 500,
    ]);
  });
});
