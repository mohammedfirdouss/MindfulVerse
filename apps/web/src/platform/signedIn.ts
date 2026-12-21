// Whether someone may be signed in on this device. Kept apart from the account
// code so that the app can answer "nobody" without loading it.

// Neon adds this to the address when someone comes back from Google.
const GOOGLE_RETURN = "neon_auth_session_verifier";
const SIGNED_IN_KEY = "mindfulverse.signedIn.v1";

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

export function mayBeSignedIn(): boolean {
  return signedIn;
}

/** Saves the person's id, so that other tabs notice when it is someone else. */
export function setSignedIn(who: string | null): void {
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

let forgetSession = (): void => {};

/** The account code's held session, dropped before any listener asks again. */
export function onForgetSession(forget: () => void): void {
  forgetSession = forget;
}

const listeners = new Set<() => void>();

/** Called when another tab signs in or out. Returns an unsubscribe function. */
export function onSessionChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

window.addEventListener("storage", ({ key }) => {
  if (key === SIGNED_IN_KEY || key === null) {
    signedIn = readSignedIn();
    forgetSession();
    for (const cb of listeners) {
      cb();
    }
  }
});
