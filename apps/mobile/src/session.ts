// Accounts on Neon. A browser keeps Neon's session cookie by itself; here it is
// kept in expo-secure-store and sent by hand. It is exchanged for the short-lived
// token that the database and the server functions accept.
import { SITE_ORIGIN } from "@mindfulverse/core/shareText";
import { NETWORK_ERROR, problemFrom } from "@mindfulverse/core/sync/neonErrors";
import * as SecureStore from "expo-secure-store";

import { NEON_AUTH_BASE_URL } from "./env";
import { fetchWithTimeout } from "./fetchWithTimeout";
import { isFresh, readToken } from "./sessionToken";
import type { SessionToken } from "./sessionToken";

const COOKIE_KEY = "mindfulverse.sessionCookie.v1";
const SESSION_COOKIE = /__Secure-neon-auth\.session_token=[^;,\s]+/u;
// Neon sends both spellings.
const CHALLENGE_COOKIES = /__Secure-neon-auth\.session_chall[ae]nge=[^;,\s]+/gu;
const VERIFIER = "neon_auth_session_verifier";
// Neon returns only to sites it trusts, so Google's answer comes back through
// this page, which passes it on to GOOGLE_RETURN_URL. It is under /assets/
// because every web service worker already sent so far leaves that alone.
const GOOGLE_RETURN_PAGE = `${SITE_ORIGIN}/assets/auth/app.html`;
export const GOOGLE_RETURN_URL = "mindfulverse://account";
export const GOOGLE_UNFINISHED =
  "Google sign-in didn't finish. Please try again.";
const HTTP_UNAUTHORIZED = 401;
export const NOT_SET_UP = "Accounts aren’t available right now.";

type Listener = () => void;
const listeners = new Set<Listener>();

/** Called when the signed-in state changes outside a screen's own call: the
 *  server is back in reach, or it ended the session. Returns an unsubscribe
 *  function. */
export function onSessionChange(cb: Listener): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const emit = () => {
  for (const cb of listeners) {
    cb();
  }
};

// Undefined until it has been read from the phone.
let cookie: string | null | undefined;
let held: SessionToken | null = null;
let loading: Promise<SessionToken | null> | null = null;
let outOfReach = false;
// Goes up when someone signs in or out, so that an answer about the session
// before it is thrown away.
let generation = 0;

// One at a time, so that signing out can't be overtaken by a slow sign-in.
let saving = Promise.resolve();

async function save(before: Promise<void>, next: string | null): Promise<void> {
  await before;
  try {
    await (next
      ? SecureStore.setItemAsync(COOKIE_KEY, next)
      : SecureStore.deleteItemAsync(COOKIE_KEY));
  } catch {
    console.warn("[session] could not save the change on this phone");
  }
}

async function setCookie(next: string | null): Promise<void> {
  generation += 1;
  cookie = next;
  held = null;
  loading = null;
  saving = save(saving, next);
  await saving;
}

async function readCookie(): Promise<string | null> {
  if (cookie === undefined) {
    const started = generation;
    const stored = await SecureStore.getItemAsync(COOKIE_KEY);
    // Someone may have signed in or out while it was being read.
    if (started === generation) {
      cookie = stored;
    }
  }
  return cookie ?? null;
}

async function request(
  path: string,
  init: { body?: object; cookie?: string | null } = {}
): Promise<Response> {
  return await fetchWithTimeout(`${NEON_AUTH_BASE_URL}${path}`, {
    body: init.body && JSON.stringify(init.body),
    // Keeps the phone's own cookie store out of it.
    credentials: "omit",
    headers: {
      "Content-Type": "application/json",
      // Neon answers only the sites it trusts.
      Origin: SITE_ORIGIN,
      ...(init.cookie ? { Cookie: init.cookie } : {}),
    },
    method: init.body ? "POST" : "GET",
  });
}

async function loadSession(): Promise<SessionToken | null> {
  const started = generation;
  let next: SessionToken | null = null;
  try {
    const current = await readCookie();
    if (!current) {
      return null;
    }
    const res = await request("/token", { cookie: current });
    if (res.ok) {
      const { token } = (await res.json()) as { token: string };
      next = readToken(token, Date.now());
    } else if (res.status !== HTTP_UNAUTHORIZED) {
      throw new Error(`token: ${res.status}`);
    }
  } catch (error) {
    if (started === generation) {
      outOfReach = true;
      throw error;
    }
  }
  if (started !== generation) {
    return await currentSession();
  }
  const changed = outOfReach || !next;
  outOfReach = false;
  if (next) {
    held = next;
  } else {
    await setCookie(null);
  }
  if (changed) {
    emit();
  }
  return next;
}

/** Who is signed in, with a token that still works. Null when nobody is.
 *  Rejects when the server or the saved session can't be reached. */
export async function currentSession({
  fresh = false,
} = {}): Promise<SessionToken | null> {
  if (!fresh && held && isFresh(held, Date.now())) {
    return held;
  }
  if (!loading) {
    const mine = loadSession().finally(() => {
      if (loading === mine) {
        loading = null;
      }
    });
    loading = mine;
  }
  return await loading;
}

/** A token for what anyone may do, never a signed-in reader's own. */
export async function anonymousToken(): Promise<string> {
  if (!NEON_AUTH_BASE_URL) {
    throw new Error(NOT_SET_UP);
  }
  const res = await request("/token/anonymous");
  if (!res.ok) {
    throw new Error(`anonymous token: ${res.status}`);
  }
  return ((await res.json()) as { token: string }).token;
}

/** What to tell the person, or null when it worked. */
type Outcome = string | null;

export interface SignInOutcome {
  problem: Outcome;
  /** The email still has to be confirmed with the code we sent. */
  needsCode: boolean;
}

async function attempt(
  path: string,
  body: object
): Promise<{ code?: string; problem: Outcome; signedIn: boolean }> {
  if (!NEON_AUTH_BASE_URL) {
    return { problem: NOT_SET_UP, signedIn: false };
  }
  try {
    const res = await request(path, { body });
    if (!res.ok) {
      const reply = (await res.json().catch(() => ({}))) as object;
      const { code, text } = problemFrom({
        error: { ...reply, status: res.status },
      });
      return { code, problem: text, signedIn: false };
    }
    const next = SESSION_COOKIE.exec(res.headers.get("set-cookie") ?? "")?.[0];
    if (next) {
      await setCookie(next);
    }
    return { problem: null, signedIn: Boolean(next) };
  } catch {
    return { problem: NETWORK_ERROR, signedIn: false };
  }
}

export async function signIn(
  email: string,
  password: string
): Promise<SignInOutcome> {
  const { code, problem, signedIn } = await attempt("/sign-in/email", {
    email,
    password,
  });
  if (code === "EMAIL_NOT_VERIFIED") {
    const unsent = await sendCode(email, "email-verification");
    return { needsCode: !unsent, problem: unsent };
  }
  return {
    needsCode: false,
    problem: problem ?? (signedIn ? null : NETWORK_ERROR),
  };
}

export async function signUp(
  email: string,
  password: string
): Promise<SignInOutcome> {
  const { problem, signedIn } = await attempt("/sign-up/email", {
    email,
    name: "",
    password,
  });
  return { needsCode: !(problem || signedIn), problem };
}

export async function confirmEmail(
  email: string,
  otp: string
): Promise<Outcome> {
  const { problem, signedIn } = await attempt("/email-otp/verify-email", {
    email,
    otp,
  });
  return problem ?? (signedIn ? null : NETWORK_ERROR);
}

/** Emails a code to confirm the address, or to set a new password. */
export async function sendCode(
  email: string,
  type: "email-verification" | "forget-password"
): Promise<Outcome> {
  const { problem } = await attempt("/email-otp/send-verification-otp", {
    email,
    type,
  });
  return problem;
}

/** Sets a new password with the emailed code, then signs in with it. */
export async function resetPassword(
  email: string,
  otp: string,
  password: string
): Promise<SignInOutcome> {
  const { problem } = await attempt("/email-otp/reset-password", {
    email,
    otp,
    password,
  });
  return problem
    ? { needsCode: false, problem }
    : await signIn(email, password);
}

// Proves to Neon that this phone started the Google sign-in it finishes.
let challenge: string | null = null;

/** The Google page to open in the browser. */
export async function startGoogleSignIn(): Promise<
  { url: string } | { problem: string }
> {
  if (!NEON_AUTH_BASE_URL) {
    return { problem: NOT_SET_UP };
  }
  try {
    const res = await request("/sign-in/social", {
      body: {
        callbackURL: GOOGLE_RETURN_PAGE,
        disableRedirect: true,
        errorCallbackURL: GOOGLE_RETURN_PAGE,
        provider: "google",
      },
    });
    const reply = (await res.json().catch(() => ({}))) as { url?: string };
    if (!res.ok) {
      return {
        problem: problemFrom({ error: { ...reply, status: res.status } }).text,
      };
    }
    const cookies = (res.headers.get("set-cookie") ?? "").match(
      CHALLENGE_COOKIES
    );
    if (!(reply.url && cookies)) {
      return { problem: NETWORK_ERROR };
    }
    challenge = cookies.join("; ");
    return { url: reply.url };
  } catch {
    return { problem: NETWORK_ERROR };
  }
}

/** Signs in with what Google sent back to GOOGLE_RETURN_URL. */
export async function finishGoogleSignIn(returnedTo: string): Promise<Outcome> {
  const mine = challenge;
  challenge = null;
  try {
    const verifier = new URL(returnedTo).searchParams.get(VERIFIER);
    if (!(verifier && mine)) {
      return GOOGLE_UNFINISHED;
    }
    const res = await request(
      `/get-session?${VERIFIER}=${encodeURIComponent(verifier)}`,
      { cookie: mine }
    );
    const next = SESSION_COOKIE.exec(res.headers.get("set-cookie") ?? "")?.[0];
    if (!(res.ok && next)) {
      return GOOGLE_UNFINISHED;
    }
    await setCookie(next);
    return null;
  } catch {
    return NETWORK_ERROR;
  }
}

/** Signs out on this phone even when the server can't be told.
 *  Turn off this device's reminder first (push.ts disableReminder, then
 *  forgetPushToken): once signed out, RLS no longer lets this device delete
 *  its own push_subscriptions row. */
export async function signOut(): Promise<void> {
  const current = await readCookie().catch(() => null);
  await setCookie(null);
  if (current) {
    try {
      await request("/sign-out", { body: {}, cookie: current });
    } catch {
      /* out of reach: the session ends by itself within a week */
    }
  }
}
