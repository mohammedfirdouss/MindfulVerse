// An in-memory Postgres with every migration applied, for tests.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS = path.join(import.meta.dirname, "..", "migrations");

// What Neon sets up before our migrations. Here both app roles also get wide
// rights on anything new, so only our own rules protect it.
const HOST = `
  CREATE ROLE anonymous;
  CREATE ROLE authenticated;
  CREATE SCHEMA auth;
  CREATE SCHEMA neon_auth;
  CREATE TABLE neon_auth."user" (id UUID PRIMARY KEY);
  CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS
    $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  GRANT USAGE ON SCHEMA public, auth TO anonymous, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT ALL ON TABLES TO anonymous, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT ALL ON FUNCTIONS TO anonymous, authenticated;
`;

export async function openTestDatabase() {
  const db = new PGlite();
  await db.exec(HOST);
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql"));
  for (const file of files.sort()) {
    // oxlint-disable-next-line no-await-in-loop -- migrations run in order
    await db.exec(readFileSync(path.join(MIGRATIONS, file), "utf-8"));
  }
  return db;
}
