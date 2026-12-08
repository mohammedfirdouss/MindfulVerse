// What the server functions share on Neon, which sets these variables itself:
// DATABASE_URL, NEON_AUTH_BASE_URL and NEON_AUTH_JWKS_URL.
import { attachDatabasePool } from "@neon/functions";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { JWTVerifyGetKey } from "jose";
import { Pool } from "pg";

export const env = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

let pool: Pool | undefined;

/** Runs SQL as the database owner, so row-level security does not apply: a
 *  query made for a reader must name their user id itself. */
export const query = async <Row>(
  sql: string,
  values: unknown[] = []
): Promise<Row[]> => {
  if (!pool) {
    pool = new Pool({ connectionString: env("DATABASE_URL"), max: 2 });
    attachDatabasePool(pool);
  }
  const { rows } = await pool.query(sql, values);
  return rows as Row[];
};

// A stolen or signed-out token works for 15 minutes elsewhere. The apps ask for a
// new one before each call, so nothing older is needed here.
const MAX_TOKEN_AGE_S = 60;
const CLOCK_TOLERANCE_S = 5;

/** The signed-in reader's id. Neon also signs tokens for signed-out visitors;
 *  those, and anything we can't verify, give null or throw. */
export const userIdFromToken = async (
  token: string,
  getKey: JWTVerifyGetKey,
  authUrl: string
): Promise<string | null> => {
  const { payload } = await jwtVerify(token, getKey, {
    algorithms: ["EdDSA"],
    audience: new URL(authUrl).origin,
    clockTolerance: CLOCK_TOLERANCE_S,
    issuer: [authUrl, new URL(authUrl).origin],
    maxTokenAge: MAX_TOKEN_AGE_S,
    requiredClaims: ["exp"],
  });
  return payload.role === "authenticated" && payload.sub ? payload.sub : null;
};

let keys: JWTVerifyGetKey | undefined;

/** The reader behind a token, or null when it isn't a valid one. */
export const signedInUserId = async (token: string): Promise<string | null> => {
  keys ??= createRemoteJWKSet(new URL(env("NEON_AUTH_JWKS_URL")));
  try {
    return await userIdFromToken(token, keys, env("NEON_AUTH_BASE_URL"));
  } catch {
    return null;
  }
};
