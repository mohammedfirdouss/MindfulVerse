// delete-account: deletes the signed-in caller's own account. The caller is
// identified only by their access token. Deleting the account removes the journal,
// progress, reminders and circles tied to it through ON DELETE CASCADE.
import { attachDatabasePool } from "@neon/functions";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { JWTVerifyGetKey } from "jose";
import { Pool } from "pg";

export interface DeleteDeps {
  /** The user id behind this access token, or null when it is not valid. */
  userIdFor: (accessToken: string) => Promise<string | null>;
  /** Deletes the account. Throws when the server refuses. */
  deleteUser: (userId: string) => Promise<void>;
}

const HTTP_OK = 200;
const HTTP_NO_CONTENT = 204;
const HTTP_UNAUTHORIZED = 401;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_SERVER_ERROR = 500;
// A stolen or signed-out token works for 15 minutes elsewhere. Deleting can't be
// undone, so it takes one issued just now.
const MAX_TOKEN_AGE_S = 60;
const CLOCK_TOLERANCE_S = 5;
const BEARER_PATTERN = /^Bearer\s+(?<token>\S+)$/u;

// No cookies are involved: only a request that carries the user's own token
// can delete anything, so any origin may call this.
const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
};

const withCors = (res: Response): Response => {
  for (const [name, value] of Object.entries(corsHeaders)) {
    res.headers.set(name, value);
  }
  return res;
};

const jsonError = (status: number, error: string, message: string): Response =>
  Response.json({ error, message }, { status });

export const handleDeleteAccount = async (
  req: Request,
  deps: DeleteDeps
): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: corsHeaders,
      status: HTTP_NO_CONTENT,
    });
  }
  if (req.method !== "POST") {
    return withCors(
      jsonError(HTTP_METHOD_NOT_ALLOWED, "method_not_allowed", "Use POST.")
    );
  }
  const token = BEARER_PATTERN.exec(req.headers.get("Authorization") ?? "")
    ?.groups?.token;
  if (!token) {
    return withCors(
      jsonError(
        HTTP_UNAUTHORIZED,
        "not_signed_in",
        "Sign in to delete your account."
      )
    );
  }
  let userId: string | null;
  try {
    userId = await deps.userIdFor(token);
  } catch {
    userId = null;
  }
  if (!userId) {
    return withCors(
      jsonError(
        HTTP_UNAUTHORIZED,
        "not_signed_in",
        "Sign in to delete your account."
      )
    );
  }
  try {
    await deps.deleteUser(userId);
  } catch {
    return withCors(
      jsonError(
        HTTP_SERVER_ERROR,
        "delete_failed",
        "Couldn't delete the account. Try again shortly."
      )
    );
  }
  return withCors(Response.json({ deleted: true }, { status: HTTP_OK }));
};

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

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

let pool: Pool | undefined;
const database = (): Pool => {
  if (!pool) {
    pool = new Pool({ connectionString: env("DATABASE_URL"), max: 2 });
    attachDatabasePool(pool);
  }
  return pool;
};

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;

// Runs on Neon, which sets these variables itself.
export default {
  fetch: async (req: Request): Promise<Response> =>
    await handleDeleteAccount(req, {
      deleteUser: async (userId) => {
        await database().query('DELETE FROM neon_auth."user" WHERE id = $1', [
          userId,
        ]);
      },
      userIdFor: async (accessToken) => {
        keys ??= createRemoteJWKSet(new URL(env("NEON_AUTH_JWKS_URL")));
        const userId = await userIdFromToken(
          accessToken,
          keys,
          env("NEON_AUTH_BASE_URL")
        );
        // A token outlives signing out by up to 15 minutes.
        const { rowCount } = await database().query(
          'SELECT 1 FROM neon_auth.session WHERE "userId" = $1 AND "expiresAt" > now() LIMIT 1',
          [userId]
        );
        return rowCount ? userId : null;
      },
    }),
};
