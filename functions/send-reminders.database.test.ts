// The scheduled run against a real (in-memory) Postgres: which rows it claims,
// releases and prunes.
import type { PGlite } from "@electric-sql/pglite";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { sendNotification } from "web-push";

import { openTestDatabase } from "../scripts/test-database.mjs";
import { query } from "./host";
import reminders from "./send-reminders";

vi.mock(import("web-push"), () => ({ sendNotification: vi.fn() }) as never);
vi.mock(import("./host"), () => ({
  env: (name: string) => name,
  query: vi.fn(),
  signedInUserId: vi.fn(),
}));

const READER = "00000000-0000-4000-8000-00000000000a";
const NOON_UTC = Date.UTC(2026, 11, 8, 12);
const TODAY = "2026-12-08";
const YESTERDAY = "2026-12-07";
const PHONE = "ExponentPushToken[made-up]";
const web = (n: number) => `https://fcm.googleapis.com/fcm/send/made-up-${n}`;

let db: PGlite;

const scheduled = async () => {
  const res = await reminders.fetch(
    new Request("https://fn.example/", {
      body: JSON.stringify({
        data: { scheduled_at: "2026-12-08T12:00:00Z" },
        invocation_id: "run-1",
        trigger: { id: "trigger-1", name: "reminders", type: "schedule" },
        version: 1,
      }),
      headers: {
        "Content-Type": "application/json",
        "x-neon-trigger-invocation-id": "run-1",
      },
      method: "POST",
    })
  );
  return await res.json();
};

const subscribe = (endpoint: string, lastSent: string | null = null) =>
  db.query(
    `INSERT INTO push_subscriptions
       (endpoint, platform, keys, reminder_time, timezone, last_sent_date, user_id)
     VALUES ($1, $2, '{}', '11:50', 'UTC', $3, $4)`,
    [endpoint, endpoint === PHONE ? "expo" : "web", lastSent, READER]
  );

/** Every stamp in the table, by endpoint. */
const stamps = async () => {
  const { rows } = await db.query<{
    endpoint: string;
    last_sent_date: string | null;
  }>("SELECT endpoint, last_sent_date FROM push_subscriptions");
  return Object.fromEntries(rows.map((r) => [r.endpoint, r.last_sent_date]));
};

const pushedTo = () =>
  vi.mocked(sendNotification).mock.calls.map(([sub]) => sub.endpoint);

const pushError = (statusCode: number) =>
  Object.assign(new Error("push"), { statusCode });

describe("a scheduled run", () => {
  beforeAll(async () => {
    db = await openTestDatabase();
    await db.query('INSERT INTO neon_auth."user" VALUES ($1)', [READER]);
  }, 60_000);

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOON_UTC, toFake: ["Date"] });
    vi.spyOn(console, "error").mockReturnValue();
    vi.spyOn(console, "log").mockReturnValue();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("exp.host")
          ? Response.json({ data: [{ status: "ok" }] })
          : Response.json([])
      )
    );
    vi.mocked(query).mockImplementation(async (sql, values) => {
      const { rows } = await db.query(sql, values);
      return rows as never;
    });
    await db.exec("DELETE FROM push_subscriptions");
  });

  afterAll(() => db.close());

  it("sends each reminder once when two runs read the same rows", async () => {
    await subscribe(web(1));
    await subscribe(web(2), YESTERDAY);
    await subscribe(PHONE);
    // Hold both runs after their first read, so neither sees the other's claim.
    const bothRead = Promise.withResolvers<null>();
    let reads = 0;
    vi.mocked(query).mockImplementation(async (sql, values) => {
      const { rows } = await db.query(sql, values);
      if (sql.includes("FROM push_subscriptions") && reads < 2) {
        reads++;
        if (reads === 2) {
          bothRead.resolve(null);
        }
        await bothRead.promise;
      }
      return rows as never;
    });
    const [first, second] = await Promise.all([scheduled(), scheduled()]);
    expect(reads).toBe(2);
    expect(first.sent + second.sent).toBe(3);
    expect(first.failed + second.failed).toBe(0);
    expect(pushedTo().sort()).toStrictEqual([web(1), web(2)]);
    const toExpo = vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).includes("exp.host"));
    expect(toExpo).toHaveLength(1);
    await expect(stamps()).resolves.toStrictEqual({
      [PHONE]: TODAY,
      [web(1)]: TODAY,
      [web(2)]: TODAY,
    });
  });

  it("claims all due rows in one query, before the first push", async () => {
    await subscribe(web(1));
    await subscribe(web(2));
    const seen: unknown[] = [];
    vi.mocked(sendNotification).mockImplementation(async () => {
      seen.push(await stamps());
      return {} as never;
    });
    await scheduled();
    const claimed = { [web(1)]: TODAY, [web(2)]: TODAY };
    expect(seen).toStrictEqual([claimed, claimed]);
    // The rows, the progress, the claim and the clean-up.
    expect(query).toHaveBeenCalledTimes(4);
  });

  it("releases only the failed sends, and a later run retries them", async () => {
    await subscribe(web(1), YESTERDAY);
    await subscribe(web(2));
    await subscribe(web(3), YESTERDAY);
    vi.mocked(sendNotification).mockImplementation(async ({ endpoint }) => {
      if (endpoint !== web(3)) {
        throw pushError(500);
      }
      return {} as never;
    });
    await expect(scheduled()).resolves.toMatchObject({ failed: 2, sent: 1 });
    await expect(stamps()).resolves.toStrictEqual({
      [web(1)]: YESTERDAY,
      [web(2)]: null,
      [web(3)]: TODAY,
    });
    vi.mocked(sendNotification).mockReset();
    await expect(scheduled()).resolves.toMatchObject({ failed: 0, sent: 2 });
    expect(pushedTo().sort()).toStrictEqual([web(1), web(2)]);
  });

  it("leaves a row that was written again after the claim", async () => {
    await subscribe(web(1));
    vi.mocked(sendNotification).mockImplementation(async () => {
      // The same stamp, from a welcome push or another run.
      await db.query("UPDATE push_subscriptions SET last_sent_date = $1", [
        TODAY,
      ]);
      throw pushError(500);
    });
    await expect(scheduled()).resolves.toMatchObject({ failed: 1, sent: 0 });
    await expect(stamps()).resolves.toStrictEqual({ [web(1)]: TODAY });
  });

  it("deletes a dead subscription", async () => {
    await subscribe(web(1));
    vi.mocked(sendNotification).mockRejectedValue(pushError(410));
    await expect(scheduled()).resolves.toMatchObject({ failed: 0, pruned: 1 });
    await expect(stamps()).resolves.toStrictEqual({});
  });

  it("counts a release that fails", async () => {
    await subscribe(web(1));
    vi.mocked(sendNotification).mockImplementation(async () => {
      vi.mocked(query).mockRejectedValue(new Error("down"));
      throw pushError(500);
    });
    await expect(scheduled()).resolves.toMatchObject({
      failed: 1,
      sent: 0,
      writeFailed: 1,
    });
  });

  it("deletes old addresses and counts, and keeps the rest", async () => {
    const old = "00000000-0000-4000-8000-000000000001";
    const recent = "00000000-0000-4000-8000-000000000002";
    await db.exec(`
      INSERT INTO api_usage (bucket, day, count) VALUES
        ('ip:192.0.2.1', current_date - 8, 1),
        ('ip:192.0.2.2', current_date - 7, 1);
      INSERT INTO circles (code, name, surah, owner_id)
        VALUES ('abcdef', 'Made up', 18, '${READER}');
    `);
    for (const [id, age] of [
      [old, "12 months 1 day"],
      [recent, "12 months"],
    ]) {
      const day = `(current_date - interval '${age}')::date`;
      await db.exec(`
        INSERT INTO active_days (install_id, day, platform)
          VALUES ('${id}', ${day}, 'web');
        INSERT INTO circle_members (install_id, circle_code, last_seen)
          VALUES ('${id}', 'abcdef', ${day});
        INSERT INTO circle_reflections (install_id, circle_code, day)
          VALUES ('${id}', 'abcdef', ${day});
        INSERT INTO surah_feelings (install_id, surah, feeling, day)
          VALUES ('${id}', 94, 'Hopeful', ${day});
      `);
    }
    await scheduled();
    const { rows } = await db.query(`
      SELECT bucket AS kept FROM api_usage
      UNION ALL SELECT 'opens ' || install_id FROM active_days
      UNION ALL SELECT 'members ' || install_id FROM circle_members
      UNION ALL SELECT 'reflections ' || install_id FROM circle_reflections
      UNION ALL SELECT 'feelings ' || install_id FROM surah_feelings`);
    expect(rows.map((r) => (r as { kept: string }).kept)).toStrictEqual([
      "ip:192.0.2.2",
      `opens ${recent}`,
      `members ${recent}`,
      `reflections ${recent}`,
      `feelings ${recent}`,
    ]);
  });

  it("still sends when the clean-up fails", async () => {
    await subscribe(web(1));
    vi.mocked(query).mockImplementation(async (sql, values) => {
      if (sql.includes("api_usage")) {
        throw new Error("down");
      }
      const { rows } = await db.query(sql, values);
      return rows as never;
    });
    await expect(scheduled()).resolves.toMatchObject({ failed: 0, sent: 1 });
  });

  it("sends nothing when the claim fails", async () => {
    await subscribe(web(1));
    vi.mocked(query).mockImplementation(async (sql, values) => {
      if (sql.startsWith("UPDATE")) {
        throw new Error("down");
      }
      const { rows } = await db.query(sql, values);
      return rows as never;
    });
    await expect(scheduled()).resolves.toStrictEqual({
      error: "internal error",
    });
    expect(sendNotification).not.toHaveBeenCalled();
    await expect(stamps()).resolves.toStrictEqual({ [web(1)]: null });
  });
});
