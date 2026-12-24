// Who can read and change what in the database. Runs every migration in an
// in-memory Postgres, so it needs no account, network or real data.
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestDatabase } from "./test-database.mjs";

const AMINA = "00000000-0000-4000-8000-00000000000a";
const BILAL = "00000000-0000-4000-8000-00000000000b";
const CARIM = "00000000-0000-4000-8000-00000000000c";
const ENTRY = "00000000-0000-4000-8000-0000000000e1";
const NEW_ENTRY = "00000000-0000-4000-8000-0000000000e2";
const INSTALL = "00000000-0000-4000-8000-0000000000f1";
const PHONE_1 = "00000000-0000-4000-8000-000000000001";
const PHONE_2 = "00000000-0000-4000-8000-000000000002";

// Every table must be in one of these groups.
const OWNED = {
  circles: {
    change: "name = 'Changed'",
    insert: (owner) =>
      `(code, name, surah, owner_id) VALUES ('bbbbbb', 'New', 1, '${owner}')`,
    owner: "owner_id",
  },
  journal_entries: {
    change: "body = 'Changed'",
    insert: (owner) =>
      `(id, body, created_at, user_id) VALUES ('${NEW_ENTRY}', 'New', 1, '${owner}')`,
    owner: "user_id",
  },
  progress: {
    change: "visits = '[1]'",
    insert: (owner) => `(user_id) VALUES ('${owner}')`,
    owner: "user_id",
  },
  push_subscriptions: {
    change: "timezone = 'Changed'",
    insert: (owner) =>
      `(endpoint, keys, reminder_time, timezone, user_id)
       VALUES ('https://push.test/new', '{}', '08:00', 'UTC', '${owner}')`,
    owner: "user_id",
  },
};
const ADD_ONLY = {
  active_days: (day = "current_date") =>
    `(install_id, day, platform) VALUES ('${INSTALL}', ${day}, 'web')`,
  circle_reflections: (day = "current_date") =>
    `(install_id, circle_code, day) VALUES ('${INSTALL}', 'aaaaaa', ${day})`,
  surah_feelings: () =>
    `(install_id, surah, feeling) VALUES ('${INSTALL}', 1, 'Hopeful')`,
};
const SERVER_ONLY = [
  "api_key_verifications",
  "api_keys",
  "api_usage",
  "circle_members",
  "circle_reads",
  "circle_surah_history",
];

const CALLABLE = [
  "circle_history",
  "circle_juz_counts",
  "circle_leave",
  "circle_mark_juz",
  "circle_mark_read",
  "circle_member_count",
  "circle_read_count",
  "circle_touch",
  "circle_week_count",
  "get_circle",
  "surah_feeling_cloud",
];

const DENIED = /permission denied|row-level security/u;
const ROLES = ["anonymous", "authenticated"];

let db;

/** Every row of every table, by table. */
async function everything(tx) {
  const tables = [...Object.keys(OWNED), ...Object.keys(ADD_ONLY)];
  const all = {};
  for (const table of [...tables, ...SERVER_ONLY]) {
    // oxlint-disable-next-line no-await-in-loop -- one transaction
    const { rows } = await tx.query(`SELECT t::text AS row FROM ${table} t`);
    all[table] = rows.map((r) => r.row).sort();
  }
  return all;
}

/** The tables one call changes, with how many rows it adds or removes. */
async function changesBy(sql) {
  const changes = {};
  await db.transaction(async (tx) => {
    const before = await everything(tx);
    await tx.exec("SET LOCAL ROLE anonymous");
    await tx.query(sql);
    await tx.exec("RESET ROLE");
    const after = await everything(tx);
    for (const [table, rows] of Object.entries(before)) {
      const added = after[table].filter((r) => !rows.includes(r)).length;
      const removed = rows.filter((r) => !after[table].includes(r)).length;
      if (added + removed > 0) {
        changes[table] = { added, removed };
      }
    }
    await tx.rollback();
  });
  return changes;
}

/** Rows read or changed by someone signed out; a refusal counts as none. */
async function reachedSignedOut(sql) {
  try {
    const { affectedRows, rows } = await runAs(null, sql);
    return affectedRows || rows.length;
  } catch (error) {
    if (DENIED.test(error.message)) {
      return 0;
    }
    throw error;
  }
}

/** Run one statement as a signed-in person, or signed out when `user` is
 *  null, then undo it. */
async function runAs(user, sql) {
  let result;
  await db.transaction(async (tx) => {
    await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [
      user ?? "",
    ]);
    await tx.exec(`SET LOCAL ROLE ${user ? "authenticated" : "anonymous"}`);
    result = await tx.query(sql);
    await tx.rollback();
  });
  return result;
}

describe("database access", () => {
  beforeAll(async () => {
    db = await openTestDatabase();
    await db.exec(`
    INSERT INTO neon_auth."user" VALUES ('${AMINA}'), ('${BILAL}'), ('${CARIM}');
    INSERT INTO journal_entries (id, body, created_at, user_id)
      VALUES ('${ENTRY}', 'Private', 1, '${AMINA}');
    INSERT INTO progress (user_id) VALUES ('${AMINA}');
    INSERT INTO push_subscriptions (endpoint, keys, reminder_time, timezone, user_id)
      VALUES ('https://push.test/amina', '{}', '08:00', 'UTC', '${AMINA}');
    INSERT INTO circles (code, name, surah, owner_id)
      VALUES ('aaaaaa', 'Friends', 67, '${AMINA}'), ('cccccc', 'Others', 2, '${CARIM}');
    INSERT INTO circles (code, name, plan, start_day, owner_id)
      VALUES ('kkkkkk', 'Ramadan', 'khatm30', '2027-02-08', '${CARIM}');
    -- History is keyed by time, and this clock can repeat within a millisecond.
    UPDATE circle_surah_history SET started_at = started_at - interval '1 day';
    UPDATE circles SET surah = 36 WHERE code = 'aaaaaa';
    INSERT INTO circle_members (install_id, circle_code) VALUES
      ('${PHONE_1}', 'aaaaaa'), ('${PHONE_2}', 'aaaaaa'), ('${PHONE_1}', 'cccccc');
    INSERT INTO circle_reflections (install_id, circle_code, day) VALUES
      ('${PHONE_1}', 'aaaaaa', current_date), ('${PHONE_1}', 'aaaaaa', current_date - 1),
      ('${PHONE_2}', 'aaaaaa', current_date), ('${PHONE_1}', 'cccccc', current_date);
  `);
  }, 60_000);

  afterAll(() => db.close());

  describe("every table", () => {
    it("is in a group here and has row-level security on", async () => {
      const { rows } = await db.query(
        `SELECT relname AS name, relrowsecurity AS secured FROM pg_class
       WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'v', 'm')
       ORDER BY relname`
      );
      const known = [
        ...Object.keys(OWNED),
        ...Object.keys(ADD_ONLY),
        ...SERVER_ONLY,
      ].sort();
      expect(rows).toStrictEqual(
        known.map((name) => ({ name, secured: true }))
      );
    });
  });

  // Adding or changing a policy must be a decision, so each is listed in full.
  it("has only the policies listed here", async () => {
    const { rows } = await db.query(
      `SELECT tablename, cmd, array_to_string(roles, ',') AS roles, qual, with_check
       FROM pg_policies WHERE permissive = 'PERMISSIVE'`
    );
    const found = rows.map(
      (r) =>
        `${r.tablename} ${r.cmd} ${r.roles} using ${r.qual} check ${r.with_check}`
    );
    const own = Object.entries(OWNED).flatMap(([table, { owner }]) => {
      const mine = `(${owner} = ( SELECT auth.uid() AS uid))`;
      return [
        `${table} SELECT authenticated using ${mine} check null`,
        `${table} INSERT authenticated using null check ${mine}`,
        `${table} UPDATE authenticated using ${mine} check ${mine}`,
        `${table} DELETE authenticated using ${mine} check null`,
      ];
    });
    const now = "((day >= (CURRENT_DATE - 1)) AND (day <= (CURRENT_DATE + 1)))";
    const addOnly = [
      `active_days INSERT anonymous,authenticated using null check ${now}`,
      `circle_reflections INSERT anonymous,authenticated using null check ${now}`,
      "surah_feelings INSERT anonymous,authenticated using null check true",
    ];
    expect(found.sort()).toStrictEqual([...own, ...addOnly].sort());
  });

  describe.each(Object.entries(OWNED))(
    "%s",
    (table, { change, insert, owner }) => {
      it("lets its owner read, change and delete it", async () => {
        const read = await runAs(AMINA, `SELECT * FROM ${table}`);
        const changed = await runAs(AMINA, `UPDATE ${table} SET ${change}`);
        const deleted = await runAs(AMINA, `DELETE FROM ${table}`);
        expect(read.rows).toHaveLength(1);
        expect(changed.affectedRows).toBe(1);
        expect(deleted.affectedRows).toBe(1);
      });

      it("lets a person add their own", async () => {
        const added = await runAs(
          BILAL,
          `INSERT INTO ${table} ${insert(BILAL)}`
        );
        expect(added.affectedRows).toBe(1);
      });

      it("hides it from everyone else", async () => {
        const read = await runAs(BILAL, `SELECT * FROM ${table}`);
        const changed = await runAs(BILAL, `UPDATE ${table} SET ${change}`);
        const deleted = await runAs(BILAL, `DELETE FROM ${table}`);
        expect(read.rows).toHaveLength(0);
        expect(changed.affectedRows).toBe(0);
        expect(deleted.affectedRows).toBe(0);
      });

      it("stops a person writing as someone else", async () => {
        await expect(
          runAs(BILAL, `INSERT INTO ${table} ${insert(AMINA)}`)
        ).rejects.toThrow(DENIED);
        await expect(
          runAs(AMINA, `UPDATE ${table} SET ${owner} = '${BILAL}'`)
        ).rejects.toThrow(DENIED);
      });

      it("gives nothing to someone signed out", async () => {
        const read = await reachedSignedOut(`SELECT * FROM ${table}`);
        const changed = await reachedSignedOut(`UPDATE ${table} SET ${change}`);
        const deleted = await reachedSignedOut(`DELETE FROM ${table}`);
        expect({ changed, deleted, read }).toStrictEqual({
          changed: 0,
          deleted: 0,
          read: 0,
        });
        await expect(
          runAs(null, `INSERT INTO ${table} ${insert(AMINA)}`)
        ).rejects.toThrow(DENIED);
      });
    }
  );

  it("stops a sync from overwriting someone else's journal entry", async () => {
    await expect(
      runAs(
        BILAL,
        `INSERT INTO journal_entries (id, body, created_at, user_id)
       VALUES ('${ENTRY}', 'Overwritten', 1, '${BILAL}')
       ON CONFLICT (id) DO UPDATE SET body = EXCLUDED.body, user_id = EXCLUDED.user_id`
      )
    ).rejects.toThrow(DENIED);
  });

  describe.each([null, BILAL])("the anonymous tables, as %s", (user) => {
    it.each(Object.entries(ADD_ONLY))(
      "%s can be added to but not read or changed",
      async (table, insert) => {
        const added = await runAs(user, `INSERT INTO ${table} ${insert()}`);
        expect(added.affectedRows).toBe(1);
        await expect(runAs(user, `SELECT * FROM ${table}`)).rejects.toThrow(
          DENIED
        );
        await expect(
          runAs(user, `UPDATE ${table} SET install_id = install_id`)
        ).rejects.toThrow(DENIED);
        await expect(runAs(user, `DELETE FROM ${table}`)).rejects.toThrow(
          DENIED
        );
      }
    );

    it("active_days notes whether it was sent signed in", async () => {
      const signedIn = async (as, sent = "") => {
        let value;
        await db.transaction(async (tx) => {
          await tx.query(
            "SELECT set_config('request.jwt.claim.sub', $1, true)",
            [as ?? ""]
          );
          await tx.exec(`SET LOCAL ROLE ${as ? "authenticated" : "anonymous"}`);
          const insert = sent
            ? `(install_id, day, platform, signed_in) VALUES ('${INSTALL}', current_date, 'web', ${sent})`
            : ADD_ONLY.active_days();
          await tx.query(`INSERT INTO active_days ${insert}`);
          await tx.exec("RESET ROLE");
          const { rows } = await tx.query(
            "SELECT signed_in FROM active_days WHERE install_id = $1",
            [INSTALL]
          );
          value = rows[0]?.signed_in;
          await tx.rollback();
        });
        return { signedIn: value };
      };
      await expect(signedIn(AMINA)).resolves.toStrictEqual({ signedIn: true });
      await expect(signedIn(null)).resolves.toStrictEqual({ signedIn: false });
      // A client can't choose the value.
      await expect(signedIn(null, "true")).resolves.toStrictEqual({
        signedIn: false,
      });
      await expect(signedIn(AMINA, "null")).resolves.toStrictEqual({
        signedIn: true,
      });
    });

    it.each(["active_days", "circle_reflections"])(
      "%s refuses a day that isn't now",
      async (table) => {
        const insert = (day) =>
          runAs(user, `INSERT INTO ${table} ${ADD_ONLY[table](day)}`);
        await expect(insert("current_date + 2")).rejects.toThrow(DENIED);
        await expect(insert("current_date - 2")).rejects.toThrow(DENIED);
      }
    );
  });

  describe("the server's own tables and functions", () => {
    // A right can be given on one column, which a table check doesn't see.
    it.each([
      ...SERVER_ONLY.map((table) => [table, ["SELECT", "INSERT", "UPDATE"]]),
      ...Object.keys(ADD_ONLY).map((table) => [table, ["SELECT", "UPDATE"]]),
    ])("%s gives the apps no %s", async (table, columnRights) => {
      const { rows } = await db.query(
        `SELECT r AS role, p AS privilege
         FROM unnest($1::text[]) r, unnest($2::text[]) p
         WHERE has_any_column_privilege(r, $4, p)
         UNION ALL
         SELECT r, p FROM unnest($1::text[]) r, unnest($3::text[]) p
         WHERE has_table_privilege(r, $4, p)`,
        [ROLES, columnRights, ["DELETE", "TRUNCATE"], `public.${table}`]
      );
      expect(rows).toStrictEqual([]);
    });

    it.each(ROLES)(
      "%s can call only the functions listed here",
      async (role) => {
        const { rows } = await db.query(
          `SELECT proname AS name FROM pg_proc
       WHERE pronamespace = 'public'::regnamespace
         AND prorettype <> 'trigger'::regtype
         AND has_function_privilege($1, oid, 'EXECUTE')
       ORDER BY proname`,
          [role]
        );
        expect(rows.map((r) => r.name)).toStrictEqual(CALLABLE);
      }
    );
  });

  describe("a circle's code", () => {
    it("can't be changed, even by its owner", async () => {
      await expect(
        runAs(AMINA, "UPDATE circles SET code = 'dddddd'")
      ).rejects.toThrow("circle code cannot change");
    });
  });

  // These functions skip row-level security, so what they do matters as much
  // as who may call them.
  describe("a circle's functions, for anyone with its code", () => {
    const call = async (sql) => {
      const { rows } = await runAs(null, `SELECT * FROM ${sql}`);
      return rows;
    };

    it("show that circle, but not who owns it", async () => {
      await expect(call("get_circle('aaaaaa')")).resolves.toStrictEqual([
        {
          code: "aaaaaa",
          name: "Friends",
          plan: null,
          start_day: null,
          surah: 36,
          updated_at: expect.any(Date),
          verse: null,
          verse_end: null,
        },
      ]);
    });

    it("show only that circle's surahs", async () => {
      await expect(call("circle_history('aaaaaa')")).resolves.toStrictEqual([
        {
          ended_at: expect.any(Date),
          started_at: expect.any(Date),
          surah: 67,
        },
        { ended_at: null, started_at: expect.any(Date), surah: 36 },
      ]);
    });

    it("show the newest 50 surahs of a long history, oldest first", async () => {
      let rows;
      await db.transaction(async (tx) => {
        await tx.exec(`
          DELETE FROM circle_surah_history WHERE circle_code = 'aaaaaa';
          INSERT INTO circle_surah_history (circle_code, surah, started_at, ended_at)
          SELECT 'aaaaaa', n, '2026-01-01'::timestamptz + n * interval '1 day',
            CASE WHEN n < 53 THEN '2026-01-02'::timestamptz + n * interval '1 day' END
          FROM generate_series(53, 1, -1) n;
          SET LOCAL ROLE anonymous;
        `);
        ({ rows } = await tx.query("SELECT * FROM circle_history('aaaaaa')"));
        await tx.rollback();
      });
      expect(rows.map((r) => r.surah)).toStrictEqual(
        Array.from({ length: 50 }, (_, i) => i + 4)
      );
      expect(rows.at(-1).ended_at).toBeNull();
    });

    it("count only that circle's phones", async () => {
      await expect(
        call("circle_member_count('aaaaaa')")
      ).resolves.toStrictEqual([{ circle_member_count: 2 }]);
      await expect(call("circle_week_count('aaaaaa')")).resolves.toStrictEqual([
        { circle_week_count: 2 },
      ]);
    });

    it.each(["zzzzzz", "%", "______"])(
      "show nothing for the code %s",
      async (code) => {
        await expect(call(`get_circle('${code}')`)).resolves.toStrictEqual([]);
        await expect(call(`circle_history('${code}')`)).resolves.toStrictEqual(
          []
        );
      }
    );

    it("change only that phone's place in the circle", async () => {
      const joined = await changesBy(
        `SELECT circle_touch('aaaaaa', '${INSTALL}')`
      );
      const left = await changesBy(
        `SELECT circle_leave('aaaaaa', '${PHONE_1}')`
      );
      expect(joined).toStrictEqual({
        circle_members: { added: 1, removed: 0 },
      });
      expect(left).toStrictEqual({ circle_members: { added: 0, removed: 1 } });
    });

    it("change only that phone's tick on a juz", async () => {
      const ticked = await changesBy(
        `SELECT * FROM circle_mark_juz('kkkkkk', '${INSTALL}', 4, true)`
      );
      expect(ticked).toStrictEqual({
        circle_members: { added: 1, removed: 0 },
        circle_reads: { added: 1, removed: 0 },
      });
      await expect(
        changesBy(
          `SELECT * FROM circle_mark_juz('aaaaaa', '${INSTALL}', 4, true)`
        )
      ).resolves.toStrictEqual({});
    });

    it.each([
      "get_circle('aaaaaa')",
      "circle_history('aaaaaa')",
      "circle_member_count('aaaaaa')",
      "circle_week_count('aaaaaa')",
      `circle_read_count('aaaaaa', '${PHONE_1}')`,
      `circle_juz_counts('kkkkkk', '${PHONE_1}')`,
      "surah_feeling_cloud(2::smallint)",
    ])("%s changes nothing", async (sql) => {
      await expect(changesBy(`SELECT * FROM ${sql}`)).resolves.toStrictEqual(
        {}
      );
    });
  });

  describe("the feelings cloud", () => {
    it("stays empty until ten people have shared", async () => {
      const share = (n) =>
        db.exec(
          `INSERT INTO surah_feelings (install_id, surah, feeling) VALUES
           ('phone-${n}', 2, 'Hopeful'), ('phone-${n}', 2, 'Moved')`
        );
      const cloud = () =>
        runAs(null, "SELECT * FROM surah_feeling_cloud(2::smallint)");
      await Promise.all(Array.from({ length: 9 }, (_, n) => share(n)));
      const nine = await cloud();
      await share(9);
      const ten = await cloud();
      const otherSurah = await runAs(
        null,
        "SELECT * FROM surah_feeling_cloud(3::smallint)"
      );
      expect(nine.rows).toStrictEqual([]);
      expect(otherSurah.rows).toStrictEqual([]);
      expect(ten.rows).toStrictEqual([
        { feeling: "Hopeful", readers: 10 },
        { feeling: "Moved", readers: 10 },
      ]);
    });
  });

  describe("deleting an account", () => {
    it("deletes everything it owns", async () => {
      const left = [];
      await db.transaction(async (tx) => {
        await tx.query('DELETE FROM neon_auth."user" WHERE id = $1', [AMINA]);
        for (const [table, { owner }] of Object.entries(OWNED)) {
          // oxlint-disable-next-line no-await-in-loop -- one transaction
          const { rows } = await tx.query(
            `SELECT * FROM ${table} WHERE ${owner} = $1`,
            [AMINA]
          );
          left.push(...rows);
        }
        await tx.rollback();
      });
      expect(left).toStrictEqual([]);
    });
  });
});
