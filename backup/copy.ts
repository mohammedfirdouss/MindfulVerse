// Reads people and their data as text, the way Postgres writes it, so every
// value goes back exactly as it was.
import { gunzipSync, gzipSync } from "node:zlib";

/** A pg client, or the in-memory Postgres in the tests. */
export interface Db {
  query(sql: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface Table {
  /** Names are quoted already, ready for SQL. */
  name: string;
  columns: string[];
  rows: (string | null)[][];
}

export interface Copy {
  madeAt: string;
  /** The Neon project it came from. */
  source: string;
  /** Tables that Neon Auth has and this code doesn't know. */
  notCopied: string[];
  tables: Table[];
}

/** A message written here, so it holds nothing from a row. */
export class CopyError extends Error {
  override name = "CopyError";
}

export const PEOPLE = 'neon_auth."user"';
export const JOURNAL = "public.journal_entries";
export const MIGRATIONS = "system.migrations";

const AUTH_TABLES = [
  PEOPLE,
  "neon_auth.account",
  "neon_auth.organization",
  "neon_auth.member",
  "neon_auth.invitation",
];
// Short-lived rows and secrets.
const LEFT_OUT = [
  "neon_auth.jwks",
  "neon_auth.project_config",
  "neon_auth.session",
  "neon_auth.verification",
];
// Google's tokens. Signing in with Google doesn't need the old ones.
const LEFT_OUT_COLUMNS = new Set([
  '"accessToken"',
  '"idToken"',
  '"refreshToken"',
]);

/** Until the transaction ends. With row_security off, Postgres stops with an
 *  error where it would otherwise hide rows. */
export const SETTINGS = `
  SELECT set_config('search_path', '', true),
    set_config('timezone', 'UTC', true),
    set_config('datestyle', 'ISO', true),
    set_config('intervalstyle', 'postgres', true),
    set_config('extra_float_digits', '1', true),
    set_config('row_security', 'off', true)`;

/** Makes the role that the backup reads with. It also gets to read tables that
 *  later migrations add to these schemas. */
export const readerSql = (password: string): string => `
  CREATE ROLE backup_reader LOGIN BYPASSRLS CONNECTION LIMIT 3 PASSWORD '${password}';
  ALTER ROLE backup_reader SET default_transaction_read_only = on;
  GRANT USAGE ON SCHEMA public, system, neon_auth TO backup_reader;
  GRANT SELECT ON ALL TABLES IN SCHEMA public, system TO backup_reader;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public, system
    GRANT SELECT ON TABLES TO backup_reader;
  GRANT SELECT ON ${AUTH_TABLES.join(", ")} TO backup_reader;`;

interface Found {
  columns: string[];
  name: string;
  sequence: boolean;
  writable: boolean;
}

/** Every table that isn't Postgres's own. Run SETTINGS first. */
export async function findTables(
  db: Db
): Promise<{ notCopied: string[]; tables: Found[] }> {
  const { rows } = await db.query(`
    SELECT c.oid::regclass::text AS name,
      c.relkind = 'S' AS sequence,
      c.relkind <> 'S' AND has_table_privilege(c.oid,
        'INSERT, UPDATE, DELETE, TRUNCATE') AS writable,
      ARRAY(SELECT quote_ident(a.attname) FROM pg_attribute a
        WHERE a.attrelid = c.oid AND a.attnum > 0
          AND NOT a.attisdropped AND a.attgenerated = ''
        ORDER BY a.attnum) AS columns
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r', 'p', 'S') AND NOT c.relispartition
      AND n.nspname <> 'information_schema' AND n.nspname !~ '^pg_'
    ORDER BY 1`);
  const all = rows as Found[];
  const isAuth = (t: Found) => t.name.startsWith("neon_auth.");
  const missing = AUTH_TABLES.filter(
    (name) => !all.some((t) => t.name === name)
  );
  if (missing.length > 0) {
    throw new CopyError(`Neon Auth has no ${missing.join(", ")}`);
  }
  const sequence = all.find((t) => t.sequence && !isAuth(t));
  if (sequence) {
    throw new CopyError(
      `${sequence.name} is a counter, which isn't copied yet`
    );
  }
  return {
    notCopied: all
      .filter((t) => isAuth(t) && !t.sequence)
      .map((t) => t.name)
      .filter((name) => ![...AUTH_TABLES, ...LEFT_OUT].includes(name)),
    tables: all
      .filter((t) => !isAuth(t) || AUTH_TABLES.includes(t.name))
      .map((t) => ({
        ...t,
        columns: t.columns.filter(
          (c) => !(isAuth(t) && LEFT_OUT_COLUMNS.has(c))
        ),
      })),
  };
}

export async function readRows(
  db: Db,
  { columns, name }: Pick<Table, "columns" | "name">
): Promise<Table["rows"]> {
  const values = columns.map((c) => `${c}::text`).join(", ");
  const { rows } = await db.query(
    `SELECT to_json(ARRAY[${values}]::text[])::text AS row FROM ${name}`
  );
  return (rows as { row: string }[]).map((r) => JSON.parse(r.row));
}

/** Everything as it was at one moment, read by a role that can't write. After
 *  an error, closing the connection ends the transaction. */
export async function readCopy(db: Db): Promise<Copy> {
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await db.query(SETTINGS);
  const { rows } = await db.query(
    `SELECT now()::text AS "madeAt",
      current_setting('neon.project_id', true) AS source`
  );
  const [{ madeAt, source }] = rows as Pick<Copy, "madeAt" | "source">[];
  if (!source) {
    throw new CopyError("the source doesn't say which Neon project it is");
  }
  const found = await findTables(db);
  const tables: Table[] = [];
  for (const { columns, name, writable } of found.tables) {
    if (writable) {
      throw new CopyError(`the reading role can change ${name}`);
    }
    try {
      tables.push({
        columns,
        name,
        rows: await readRows(db, { columns, name }),
      });
    } catch (error) {
      throw new CopyError(`can't read ${name} (${errorCode(error)})`);
    }
  }
  await db.query("COMMIT");
  return { madeAt, notCopied: found.notCopied, source, tables };
}

/** Postgres puts row contents in its messages, so only the code is shown. */
export const errorCode = (error: unknown): string => {
  if (error instanceof CopyError) {
    return error.message;
  }
  const { code, message } = (error ?? {}) as Partial<
    Record<"code" | "message", string>
  >;
  // pg gives a timeout no code.
  return code ?? (/timeout/iu.test(message ?? "") ? "timeout" : "no code");
};

export const countRows = ({ tables }: Copy): Record<string, number> =>
  Object.fromEntries(tables.map((t) => [t.name, t.rows.length]));

export const pack = (copy: Copy): Buffer => gzipSync(JSON.stringify(copy));

export const unpack = (data: Uint8Array): Copy =>
  JSON.parse(gunzipSync(data).toString("utf-8"));
