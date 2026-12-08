// Saves a copy of the main database every hour and deletes copies before they
// are 35 days old. Only Neon's schedule can start it (see neon.ts).
import { parseTriggerDelivery } from "@neon/functions/triggers";
import { Client } from "pg";

import {
  CopyError,
  countRows,
  errorCode,
  JOURNAL,
  pack,
  PEOPLE,
  readCopy,
} from "./copy";
import type { Copy, Db } from "./copy";

// Neon keeps deleted rows for 6 more hours, and a run can be missed.
export const KEEP_DAYS = 34;

/** After this, only the first copy of each day stays. */
export const KEEP_HOURLY_DAYS = 3;

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS copies (
    hour TIMESTAMPTZ PRIMARY KEY,
    made_at TIMESTAMPTZ NOT NULL,
    counts JSONB NOT NULL,
    not_copied JSONB NOT NULL,
    data BYTEA NOT NULL
  )`;
const DELETE_OLD = `
  DELETE FROM copies c
  WHERE c.hour <= now() - interval '${KEEP_DAYS} days'
    OR (c.hour <= now() - interval '${KEEP_HOURLY_DAYS} days' AND EXISTS (
      SELECT 1 FROM copies earlier WHERE earlier.hour < c.hour
        AND earlier.hour >= date_trunc('day', c.hour, 'UTC')))
  RETURNING c.hour`;
const FIND_THIS_HOUR = `
  SELECT hour FROM copies WHERE hour = date_trunc('hour', now(), 'UTC')`;
// Neon can run a schedule twice. The first copy of an hour stays.
const SAVE = `
  INSERT INTO copies (hour, made_at, counts, not_copied, data)
  VALUES (date_trunc('hour', $1::timestamptz, 'UTC'), $1, $2, $3, $4)
  ON CONFLICT (hour) DO NOTHING`;

/** Deletes first, so old copies go even when a new one can't be made. */
export async function saveCopy(
  own: Db,
  readSource: () => Promise<Copy>
): Promise<Record<string, number>> {
  await own.query(CREATE_TABLE);
  const { rows: old } = await own.query(DELETE_OLD);
  console.log("save-copy: deleted", old.length);
  const { rows: made } = await own.query(FIND_THIS_HOUR);
  if (made.length > 0) {
    return { saved: 0 };
  }
  const copy = await readSource();
  const counts = countRows(copy);
  const data = pack(copy);
  await own.query(SAVE, [
    copy.madeAt,
    JSON.stringify(counts),
    JSON.stringify(copy.notCopied),
    data,
  ]);
  return {
    bytes: data.length,
    journalEntries: counts[JOURNAL],
    people: counts[PEOPLE],
    saved: 1,
  };
}

const CONNECT_TIMEOUT_MS = 30_000;
const QUERY_TIMEOUT_MS = 300_000;

async function connected<Result>(
  name: string,
  work: (db: Client) => Promise<Result>
): Promise<Result> {
  const url = new URL(process.env[name] ?? "");
  url.searchParams.set("sslmode", "verify-full");
  const db = new Client({
    connectionString: url.href,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    query_timeout: QUERY_TIMEOUT_MS,
  });
  // A dropped connection already fails the query that was using it.
  db.on("error", () => {});
  try {
    await db.connect();
    return await work(db);
  } catch (error) {
    // pg gives a timeout no code.
    if (error instanceof Error && /timeout/iu.test(error.message)) {
      throw new CopyError(`${name} didn't answer in time`);
    }
    throw error;
  } finally {
    await db.end();
  }
}

const reply = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status,
  });

export default {
  fetch: async (req: Request): Promise<Response> => {
    // Neon strips its own headers from outside calls, so only the schedule passes.
    const delivery = await parseTriggerDelivery(req);
    if (!(delivery.ok && delivery.invocation.type === "schedule")) {
      return reply({ error: "unauthorized" }, 401);
    }
    try {
      const result = await connected("DATABASE_URL_UNPOOLED", (own) =>
        saveCopy(own, () => connected("SOURCE_DATABASE_URL", readCopy))
      );
      console.log("save-copy:", JSON.stringify(result));
      return reply(result, 200);
    } catch (error) {
      console.error("save-copy: FAILED,", errorCode(error));
      return reply({ error: "no copy made" }, 500);
    }
  },
};
