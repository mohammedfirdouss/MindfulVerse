// Neon: the database and server functions for the Android app.
import { SITE_ORIGIN } from "@mindfulverse/core/shareText";
import type { Backend } from "@mindfulverse/core/sync/backend";
import { NeonPostgrestClient, fetchWithToken } from "@neon/postgrest-js";

import {
  NEON_BRANCH_ID,
  NEON_DATA_API_URL,
  NEON_FUNCTION_HOST_SUFFIX,
} from "../env";
import { fetchWithTimeout } from "../fetchWithTimeout";
import { anonymousToken, currentSession, NOT_SET_UP } from "../session";

function database(token: () => Promise<string>) {
  return new NeonPostgrestClient({
    // A build without the Neon addresses never gets a token, so it sends nothing.
    dataApiUrl: NEON_DATA_API_URL || SITE_ORIGIN,
    options: { global: { fetch: fetchWithToken(token, fetchWithTimeout) } },
  });
}

const anonymousDatabase = database(anonymousToken);

const readerDatabase = database(
  async () => (await currentSession())?.token ?? (await anonymousToken())
);

export const neonBackend: Backend = {
  currentUser: async () => (await currentSession())?.user ?? null,
  database: async () => readerDatabase,
  insertAnonymously: async (table, row) => {
    const { error } = await anonymousDatabase.from(table).insert([row]);
    return error;
  },
  invoke: async (name, body) => {
    // Deleting an account takes a token issued just now.
    const token = (await currentSession({ fresh: true }))?.token;
    if (!(token && NEON_BRANCH_ID && NEON_FUNCTION_HOST_SUFFIX)) {
      return { error: new Error(NOT_SET_UP) };
    }
    // Neon allows only letters and digits in a function's name.
    const slug = name.replaceAll("-", "");
    const res = await fetchWithTimeout(
      `https://${NEON_BRANCH_ID}-${slug}${NEON_FUNCTION_HOST_SUFFIX}`,
      {
        body: JSON.stringify(body ?? {}),
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      }
    );
    return { error: res.ok ? null : new Error(`${name}: ${res.status}`) };
  },
};
