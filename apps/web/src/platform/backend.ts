// The account code (about 90 KB) loads only when something needs the server,
// because most people never sign in.
import type { Backend } from "@mindfulverse/core/sync/backend";

import { mayBeSignedIn } from "./signedIn";

const neon = async () => (await import("./neon")).neonBackend;

export const webBackend: Backend = {
  currentUser: async () =>
    mayBeSignedIn() ? await (await neon()).currentUser() : null,
  database: async () => await (await neon()).database(),
  insertAnonymously: async (table, row) =>
    await (await neon()).insertAnonymously(table, row),
  invoke: async (name, body) => await (await neon()).invoke(name, body),
};
