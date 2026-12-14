// The server behind accounts, sync and circles. Each app brings its own at
// startup, because the web and Android sign people in differently.
import type { NeonPostgrestClient } from "@neon/postgrest-js";

export interface AccountUser {
  id: string;
  email: string;
  name?: string;
}

export interface Backend {
  /** Null when nobody is signed in. Rejects when the server can't be reached. */
  currentUser: () => Promise<AccountUser | null>;
  /** A promise, so that an app can load its server code on first use. */
  database: () => Promise<Pick<NeonPostgrestClient, "from" | "rpc">>;
  /** Adds a row without ever sending a signed-in reader's token. Resolves to
   *  the error, or null. */
  insertAnonymously: (
    table: string,
    row: Record<string, unknown>
  ) => Promise<unknown>;
  /** Calls one of our server functions as the signed-in reader. */
  invoke: (
    name: string,
    body?: Record<string, unknown>
  ) => Promise<{ error: unknown }>;
}

/** Live binding: undefined until configureBackend() runs. */
// oxlint-disable-next-line import/no-mutable-exports -- live binding set by configureBackend()
export let backend: Backend;

export function configureBackend(next: Backend): void {
  backend = next;
}
