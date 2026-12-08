// Neon: accounts, the database and server functions for the web app.
import type { AccountUser, Backend } from "@mindfulverse/core/sync/backend";
import {
  BetterAuthVanillaAdapter,
  NeonPostgrestClient,
  fetchWithToken,
} from "@neon/neon-js";
import { createAuthClient } from "@neon/neon-js/auth";

import { fetchWithTimeout, timeoutSignal } from "./fetchWithTimeout";
import { functionUrl } from "./functionUrl";
import { holdSession } from "./heldSession";
import { NETWORK_ERROR, problemFrom } from "./neonErrors";

const { NEON_AUTH_BASE_URL: AUTH_URL, NEON_DATA_API_URL: DATA_URL } =
  import.meta.env;

const NOT_SET_UP = "Accounts aren't available right now.";
// Neon adds this to the address when someone comes back from Google.
const GOOGLE_RETURN = "neon_auth_session_verifier";
const SIGNED_IN_KEY = "mindfulverse.signedIn.v1";

// A build without the Neon addresses still runs, signed out.
const auth =
  AUTH_URL && DATA_URL
    ? createAuthClient(AUTH_URL, {
        adapter: BetterAuthVanillaAdapter({
          fetchOptions: {
            // The library's own timeout stops once the headers arrive.
            onRequest: (request) => {
              request.signal = timeoutSignal(request.signal);
            },
          },
        }),
      })
    : null;

// The session cookie can't be read here, so this remembers that there may be
// one. People who never signed in then cost no request.
let signedIn =
  new URLSearchParams(window.location.search).has(GOOGLE_RETURN) ||
  readSignedIn();

function readSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_IN_KEY) !== null;
  } catch {
    // Storage blocked: ask the server.
    return true;
  }
}

/** Saves the person's id, so that other tabs notice when it is someone else. */
function setSignedIn(who: string | null): void {
  signedIn = who !== null;
  try {
    if (who === null) {
      localStorage.removeItem(SIGNED_IN_KEY);
    } else {
      localStorage.setItem(SIGNED_IN_KEY, who);
    }
  } catch {
    /* storage blocked: kept for this visit only */
  }
}

// Until the server has said who it is.
const SOMEONE = "1";

// Neon's library remembers sessions too, but a late reply can bring back one
// that has ended, so this always skips its copy.
const ASK_SERVER = { headers: { "X-Force-Fetch": "true" } };

const held = holdSession(async () => {
  if (!(auth && signedIn)) {
    return null;
  }
  const { data, error } = await auth.getSession({ fetchOptions: ASK_SERVER });
  if (error) {
    throw new Error(error.message ?? NETWORK_ERROR);
  }
  return data;
});

const listeners = new Set<() => void>();

/** Called when another tab signs in or out. Returns an unsubscribe function. */
export function onSessionChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

window.addEventListener("storage", ({ key }) => {
  if (key === SIGNED_IN_KEY || key === null) {
    signedIn = readSignedIn();
    held.changed();
    for (const cb of listeners) {
      cb();
    }
  }
});

async function session(options?: { fresh: boolean }) {
  const data = await held.current(options);
  if (!signedIn) {
    return null;
  }
  setSignedIn(data?.user.id ?? null);
  return data;
}

async function anonymousToken(): Promise<string> {
  const { data } = (await auth?.getAnonymousToken()) ?? {};
  if (!data?.token) {
    throw new Error(NOT_SET_UP);
  }
  return data.token;
}

const asReader = fetchWithToken(
  async () => (await session())?.session.token ?? (await anonymousToken()),
  fetchWithTimeout
);

function database(send: typeof fetch) {
  return new NeonPostgrestClient({
    dataApiUrl: DATA_URL ?? window.location.origin,
    options: { global: { fetch: send } },
  });
}

const anonymousDatabase = database(
  fetchWithToken(anonymousToken, fetchWithTimeout)
);

async function currentUser(): Promise<AccountUser | null> {
  const user = (await session())?.user;
  return user
    ? { email: user.email, id: user.id, name: user.name || undefined }
    : null;
}

/** Asks the server again, and rejects when it can't be reached. */
export async function recheckUser(): Promise<AccountUser | null> {
  held.changed();
  return await currentUser();
}

export const neonBackend: Backend = {
  currentUser,
  // The same query builder as InsForge's, in a newer version.
  database: database(asReader) as unknown as Backend["database"],
  insertAnonymously: async (table, row) => {
    const { error } = await anonymousDatabase.from(table).insert([row]);
    return error;
  },
  invoke: async (name, body) => {
    // The functions take only a token issued just now.
    const token = (await session({ fresh: true }))?.session.token;
    const url = functionUrl(name);
    if (!(token && url)) {
      return { error: new Error(NOT_SET_UP) };
    }
    const res = await fetchWithTimeout(url, {
      body: JSON.stringify(body ?? {}),
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      method: "POST",
    });
    return { error: res.ok ? null : new Error(`${name}: ${res.status}`) };
  },
};

/** What to tell the person, or null when it worked. */
type Outcome = string | null;

async function attempt(
  call: (client: NonNullable<typeof auth>) => Promise<{ error: unknown }>
): Promise<{ code?: string; problem: Outcome }> {
  if (!auth) {
    return { problem: NOT_SET_UP };
  }
  try {
    const reply = await call(auth);
    if (!reply.error) {
      return { problem: null };
    }
    const { code, text } = problemFrom(reply);
    return { code, problem: text };
  } catch (error) {
    const { code, text } = problemFrom(error);
    return { code, problem: text };
  } finally {
    // Even after a failure: the server may have done it and the reply got lost.
    held.changed();
  }
}

export interface SignInOutcome {
  problem: Outcome;
  /** The email still has to be confirmed with the code we sent. */
  needsCode: boolean;
}

export async function signIn(
  email: string,
  password: string
): Promise<SignInOutcome> {
  const { code, problem } = await attempt((c) =>
    c.signIn.email({ email, password })
  );
  if (code === "EMAIL_NOT_VERIFIED") {
    const unsent = await sendCode(email, "email-verification");
    return { needsCode: !unsent, problem: unsent };
  }
  if (!problem) {
    setSignedIn(SOMEONE);
  }
  return { needsCode: false, problem };
}

export async function signUp(
  email: string,
  password: string
): Promise<SignInOutcome> {
  let needsCode = false;
  const { problem } = await attempt(async (c) => {
    const reply = await c.signUp.email({ email, name: "", password });
    needsCode = !reply.error && !reply.data?.token;
    return reply;
  });
  if (!(problem || needsCode)) {
    setSignedIn(SOMEONE);
  }
  return { needsCode, problem };
}

export async function confirmEmail(
  email: string,
  otp: string
): Promise<Outcome> {
  const { problem } = await attempt((c) =>
    c.emailOtp.verifyEmail({ email, otp })
  );
  if (!problem) {
    setSignedIn(SOMEONE);
  }
  return problem;
}

/** Emails a code to confirm the address, or to set a new password. */
export async function sendCode(
  email: string,
  type: "email-verification" | "forget-password"
): Promise<Outcome> {
  const { problem } = await attempt((c) =>
    c.emailOtp.sendVerificationOtp({ email, type })
  );
  return problem;
}

/** Sets a new password with the emailed code, then signs in with it. */
export async function resetPassword(
  email: string,
  otp: string,
  password: string
): Promise<SignInOutcome> {
  const { problem } = await attempt((c) =>
    c.emailOtp.resetPassword({ email, otp, password })
  );
  return problem
    ? { needsCode: false, problem }
    : await signIn(email, password);
}

/** Leaves the page for Google, unless something goes wrong first. */
export async function signInWithGoogle(): Promise<Outcome> {
  const { problem } = await attempt((c) =>
    c.signIn.social({
      callbackURL: `${window.location.origin}/account`,
      provider: "google",
    })
  );
  return problem;
}

export async function signOut(): Promise<Outcome> {
  const { problem } = await attempt((c) => c.signOut());
  if (!problem) {
    setSignedIn(null);
  }
  return problem;
}

/** For after the account is deleted, when the server has no session to end. */
export async function forgetSession(): Promise<void> {
  await signOut();
  setSignedIn(null);
}
