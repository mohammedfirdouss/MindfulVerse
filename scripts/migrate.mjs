// Applies the database changes in migrations/ that a Neon branch doesn't have.
// Run from the repo root: node scripts/migrate.mjs <branch name>
// The name must match NEON_BRANCH in .env, so a change can't reach the wrong one.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { Client } from "pg";

const ROOT = path.join(import.meta.dirname, "..");
const MIGRATIONS = path.join(ROOT, "migrations");

process.loadEnvFile(path.join(ROOT, ".env"));
const { DATABASE_URL_UNPOOLED, NEON_BRANCH } = process.env;
const [branch] = process.argv.slice(2);
if (!branch || branch !== NEON_BRANCH) {
  throw new Error(
    `.env points at "${NEON_BRANCH}". Run: node scripts/migrate.mjs ${NEON_BRANCH}`
  );
}

const url = new URL(DATABASE_URL_UNPOOLED);
url.searchParams.set("sslmode", "verify-full");
const db = new Client({ connectionString: url.href });
await db.connect();
try {
  // All or nothing, and one run at a time.
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(20260915)");
  await db.query(`
    CREATE SCHEMA IF NOT EXISTS system;
    CREATE TABLE IF NOT EXISTS system.migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
  const { rows } = await db.query("SELECT name FROM system.migrations");
  const applied = new Set(rows.map((r) => r.name));
  const pending = readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith(".sql") && !applied.has(f))
    .sort();
  for (const name of pending) {
    console.log(name);
    await db.query(readFileSync(path.join(MIGRATIONS, name), "utf-8"));
    await db.query("INSERT INTO system.migrations (name) VALUES ($1)", [name]);
  }
  // The Data API reads the tables once and keeps them until told otherwise.
  await db.query("NOTIFY pgrst, 'reload schema'");
  await db.query("COMMIT");
  console.log(`${branch}: ${pending.length} applied`);
} finally {
  // Closing without COMMIT undoes everything.
  await db.end();
}
