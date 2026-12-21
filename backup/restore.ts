// Puts a copy into a new project. Everything is restored, or nothing is.
import {
  CopyError,
  errorCode,
  findTables,
  MIGRATIONS,
  readRows,
  SETTINGS,
} from "./copy.ts";
import type { Copy, Db, Table } from "./copy.ts";

async function ask<Row>(db: Db, sql: string): Promise<Row[]> {
  const { rows } = await db.query(sql);
  return rows as Row[];
}

async function checkTarget(db: Db, copy: Copy): Promise<void> {
  const [target] = await ask<{ project: string | null; ready: boolean }>(
    db,
    `SELECT current_setting('neon.project_id', true) AS project,
      to_regclass('neon_auth."user"') IS NOT NULL
        AND to_regprocedure('auth.uid()') IS NOT NULL
        AND to_regclass('${MIGRATIONS}') IS NOT NULL AS ready`
  );
  if (!target.project || target.project === copy.source) {
    throw new CopyError("this is the project the copy came from");
  }
  if (!target.ready) {
    throw new CopyError(
      "turn on Neon Auth and the Data API and apply the migrations first"
    );
  }
  const applied = await ask<{ name: string }>(
    db,
    `SELECT name FROM ${MIGRATIONS}`
  );
  const here = new Set(applied.map((m) => m.name));
  const migrations = copy.tables.find((t) => t.name === MIGRATIONS);
  const nameAt = migrations?.columns.indexOf("name") ?? -1;
  const inCopy = new Set(migrations?.rows.map((r) => r[nameAt] ?? ""));
  const different = [
    ...[...here].filter((name) => !inCopy.has(name)),
    ...[...inCopy].filter((name) => !here.has(name)),
  ];
  if (different.length > 0) {
    throw new CopyError(
      `the migrations differ from the copy's: ${different.join(", ")}`
    );
  }
  const { tables } = await findTables(db);
  for (const { name } of tables) {
    const rows = await ask(db, `SELECT 1 FROM ${name} LIMIT 1`);
    if (rows.length > 0 && name !== MIGRATIONS) {
      throw new CopyError(`${name} already has rows`);
    }
  }
}

/** Tables that others point at come first. */
async function inOrder(db: Db, tables: Table[]): Promise<Table[]> {
  const links = await ask<{ child: string; parent: string }>(
    db,
    `SELECT conrelid::regclass::text AS child, confrelid::regclass::text AS parent
     FROM pg_constraint WHERE contype = 'f'`
  );
  const ordered = new Set<Table>();
  const seen = new Set<string>();
  const add = (table: Table | undefined) => {
    if (!table || seen.has(table.name)) {
      return;
    }
    seen.add(table.name);
    for (const { child, parent } of links) {
      if (child === table.name) {
        add(tables.find((t) => t.name === parent));
      }
    }
    ordered.add(table);
  };
  for (const table of tables) {
    add(table);
  }
  return [...ordered];
}

async function load(db: Db, { columns, name, rows }: Table): Promise<void> {
  const types = await ask<{ column: string; type: string }>(
    db,
    `SELECT quote_ident(attname) AS column, format_type(atttypid, atttypmod) AS type
     FROM pg_attribute WHERE attrelid = '${name}'::regclass AND attnum > 0`
  );
  const typeOf = new Map(types.map((t) => [t.column, t.type]));
  const values = columns.map((c, i) => `(r ->> ${i})::${typeOf.get(c)}`);
  // Triggers would add and change rows. Neon Auth's tables have none.
  const ours = !name.startsWith("neon_auth.");
  if (ours) {
    await db.query(`ALTER TABLE ${name} DISABLE TRIGGER USER`);
  }
  await db.query(
    `INSERT INTO ${name} (${columns.join(", ")}) OVERRIDING SYSTEM VALUE
     SELECT ${values.join(", ")} FROM json_array_elements($1::json) r`,
    [JSON.stringify(rows)]
  );
  if (ours) {
    await db.query(`ALTER TABLE ${name} ENABLE TRIGGER USER`);
  }
}

const sorted = (rows: Table["rows"]): string[] =>
  rows.map((r) => JSON.stringify(r)).sort();

/** Restores a copy and compares every value. Gives the rows per table. */
export async function restore(
  db: Db,
  copy: Copy
): Promise<Record<string, number>> {
  await db.query("BEGIN");
  let step = "checking the project";
  try {
    await db.query(SETTINGS);
    await checkTarget(db, copy);
    await db.query(`DELETE FROM ${MIGRATIONS}`);
    for (const table of await inOrder(db, copy.tables)) {
      step = `loading ${table.name}`;
      await load(db, table);
    }
    const counts: Record<string, number> = {};
    for (const table of copy.tables) {
      step = `comparing ${table.name}`;
      const restored = sorted(await readRows(db, table));
      const expected = sorted(table.rows);
      if (
        restored.length !== expected.length ||
        restored.some((row, i) => row !== expected[i])
      ) {
        throw new CopyError("the values differ");
      }
      counts[table.name] = restored.length;
    }
    step = "saving";
    await db.query("COMMIT");
    return counts;
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    throw new CopyError(`nothing was restored, ${step}: ${errorCode(error)}`);
  }
}
