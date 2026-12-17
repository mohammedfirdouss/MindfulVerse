// delete-account: deletes the signed-in caller's own account. The caller is
// identified only by their access token, and the request names the account the
// page showed, so a page left open can't delete whoever signed in since. Deleting the account removes the journal,
// progress, reminders and circles tied to it through ON DELETE CASCADE.
import { query, signedInUserId } from "./host";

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
const HTTP_CONFLICT = 409;
const HTTP_SERVER_ERROR = 500;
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

const namedUserId = async (req: Request): Promise<unknown> => {
  try {
    return ((await req.json()) as { userId?: unknown } | null)?.userId;
  } catch {
    return null;
  }
};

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
  if ((await namedUserId(req)) !== userId) {
    return withCors(
      jsonError(
        HTTP_CONFLICT,
        "other_account",
        "You're signed in to a different account."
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

export default {
  fetch: async (req: Request): Promise<Response> =>
    await handleDeleteAccount(req, {
      deleteUser: async (userId) => {
        await query('DELETE FROM neon_auth."user" WHERE id = $1', [userId]);
      },
      userIdFor: async (token) => {
        const userId = await signedInUserId(token);
        if (!userId) {
          return null;
        }
        // A token outlives signing out by up to 15 minutes.
        const sessions = await query(
          'SELECT 1 FROM neon_auth.session WHERE "userId" = $1 AND "expiresAt" > now() LIMIT 1',
          [userId]
        );
        return sessions.length > 0 ? userId : null;
      },
    }),
};
