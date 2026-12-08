// The InsForge client, used by the Android app only. The web app uses Neon
// (apps/web/src/platform/neon.ts).
import { createClient } from "@insforge/sdk";
import type { InsForgeClient, InsForgeConfig } from "@insforge/sdk";

import { configureBackend } from "./backend";

const TRAILING_SLASHES = /\/+$/u;

/** Live binding: undefined until configureInsforge() runs. */
// oxlint-disable-next-line import/no-mutable-exports -- live binding set by configureInsforge()
export let insforge: InsForgeClient;

export function configureInsforge(config: InsForgeConfig): void {
  const client = createClient(config);
  insforge = client;
  configureBackend({
    currentUser: async () => {
      const { data, error } = await client.auth.getCurrentUser();
      const user = error ? null : data?.user;
      return user
        ? {
            email: user.email,
            id: user.id,
            name: user.profile?.name ?? undefined,
          }
        : null;
    },
    database: client.database,
    // A plain request with the public key: the client would attach a signed-in
    // reader's token.
    insertAnonymously: async (table, row) => {
      const { anonKey, baseUrl } = config;
      if (!(anonKey && baseUrl)) {
        return new Error("InsForge is not configured");
      }
      const res = await fetch(
        `${baseUrl.replace(TRAILING_SLASHES, "")}/api/database/records/${table}`,
        {
          body: JSON.stringify([row]),
          headers: {
            Authorization: `Bearer ${anonKey}`,
            "Content-Type": "application/json",
          },
          method: "POST",
        }
      );
      return res.ok
        ? null
        : { code: String(res.status), statusCode: res.status };
    },
    invoke: async (name, body) =>
      await client.functions.invoke(name, { body, method: "POST" }),
  });
}
