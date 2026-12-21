// session.ts against a fake server and a fake SecureStore.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const COOKIE_KEY = "mindfulverse.sessionCookie.v1";
const COOKIE = "__Secure-neon-auth.session_token=abc.def%3D";

const store = new Map<string, string>();
/** Runs while the phone reads the saved session. */
let reading: () => unknown = () => {};
vi.mock(import("expo-secure-store"), () => ({
  deleteItemAsync: async (k: string) => void store.delete(k),
  getItemAsync: async (k: string) => {
    const stored = store.get(k) ?? null;
    await reading();
    return stored;
  },
  setItemAsync: async (k: string, v: string) => void store.set(k, v),
}));
vi.mock(import("./env"), () => ({
  NEON_AUTH_BASE_URL: "https://auth.test",
  NEON_BRANCH_ID: "br",
  NEON_DATA_API_URL: "https://data.test",
  NEON_FUNCTION_HOST_SUFFIX: ".fn.test",
}));

const jwt = (sub: string) =>
  `h.${btoa(JSON.stringify({ email: `${sub}@x.co`, exp: 900, iat: 0, sub }))}.s`;
const signedIn = () =>
  Response.json(
    { token: "t" },
    {
      headers: {
        "set-cookie": `other=1; Path=/, ${COOKIE}; Max-Age=604800; HttpOnly`,
      },
    }
  );
const tokenFor = (sub: string) => Response.json({ token: jwt(sub) });
const refused = (status: number, code: string) =>
  Response.json({ code, message: code }, { status });

type Answer = () => Response | Promise<Response>;
let answers: Record<string, Answer>;
const send = vi.fn(async (url: string, _init: RequestInit) => {
  const answer = answers[new URL(url).pathname];
  if (!answer) {
    throw new Error(`unexpected request: ${url}`);
  }
  return await answer();
});
const headersOf = (call: number) =>
  new Headers(send.mock.calls[call]?.[1].headers);

async function load() {
  vi.resetModules();
  return await import("./session");
}

beforeEach(() => {
  store.clear();
  reading = () => {};
  answers = {};
  send.mockClear();
  vi.stubGlobal("fetch", send);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("signing in", () => {
  it("keeps the session cookie and gets a token with it", async () => {
    const s = await load();
    answers = {
      "/sign-in/email": signedIn,
      "/token": () => tokenFor("u1"),
    };
    await expect(s.signIn("a@b.co", "pw")).resolves.toStrictEqual({
      needsCode: false,
      problem: null,
    });
    expect(store.get(COOKIE_KEY)).toBe(COOKIE);
    expect((await s.currentSession())?.user.id).toBe("u1");
    expect(headersOf(1).get("cookie")).toBe(COOKIE);
    expect(headersOf(1).get("origin")).toBe("https://mindfulverse.app");
    expect(send.mock.calls[1]?.[1].credentials).toBe("omit");
    await s.currentSession();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("sends a code when the email isn't confirmed yet", async () => {
    const s = await load();
    answers = {
      "/email-otp/send-verification-otp": () => Response.json({}),
      "/sign-in/email": () => refused(403, "EMAIL_NOT_VERIFIED"),
    };
    await expect(s.signIn("a@b.co", "pw")).resolves.toStrictEqual({
      needsCode: true,
      problem: null,
    });
  });

  it("says what went wrong", async () => {
    const s = await load();
    answers = {
      "/sign-in/email": () => refused(401, "INVALID_EMAIL_OR_PASSWORD"),
    };
    expect((await s.signIn("a@b.co", "pw")).problem).toMatch(/don't match/u);
    answers = {};
    expect((await s.signIn("a@b.co", "pw")).problem).toMatch(/Couldn’t reach/u);
    expect(store.size).toBe(0);
  });

  it("asks for the code after signing up", async () => {
    const s = await load();
    answers = {
      "/email-otp/verify-email": signedIn,
      "/sign-up/email": () => Response.json({ token: null }),
    };
    expect((await s.signUp("a@b.co", "pw")).needsCode).toBeTruthy();
    expect(store.size).toBe(0);
    await expect(s.confirmEmail("a@b.co", "123456")).resolves.toBeNull();
    expect(store.get(COOKIE_KEY)).toBe(COOKIE);
  });
});

describe("signing in with Google", () => {
  const CHALLENGE =
    "__Secure-neon-auth.session_challenge=c1; __Secure-neon-auth.session_challange=c1";
  const started = () =>
    Response.json(
      { redirect: false, url: "https://auth.test/to-google" },
      {
        headers: {
          "set-cookie": CHALLENGE.split("; ")
            .map((c) => `${c}; Max-Age=600; HttpOnly`)
            .join(", "),
        },
      }
    );
  const back = (query: string) => `mindfulverse://account?${query}`;

  it("opens Google, then signs in with what comes back", async () => {
    const s = await load();
    answers = {
      "/get-session": signedIn,
      "/sign-in/social": started,
      "/token": () => tokenFor("g1"),
    };
    await expect(s.startGoogleSignIn()).resolves.toStrictEqual({
      url: "https://auth.test/to-google",
    });
    const body = JSON.parse(String(send.mock.calls[0]?.[1].body));
    expect(body).toMatchObject({
      callbackURL: "https://mindfulverse.app/assets/auth/app.html",
      disableRedirect: true,
      provider: "google",
    });
    await expect(
      s.finishGoogleSignIn(back("neon_auth_session_verifier=v%2B1"))
    ).resolves.toBeNull();
    const [url] = send.mock.calls[1] ?? [];
    expect(
      new URL(String(url)).searchParams.get("neon_auth_session_verifier")
    ).toBe("v+1");
    expect(headersOf(1).get("cookie")).toBe(CHALLENGE);
    expect(store.get(COOKIE_KEY)).toBe(COOKIE);
    expect((await s.currentSession())?.user.id).toBe("g1");
  });

  it("finishes only a sign-in this phone started, and only once", async () => {
    const s = await load();
    answers = { "/get-session": signedIn, "/sign-in/social": started };
    const verified = back("neon_auth_session_verifier=v1");
    await expect(s.finishGoogleSignIn(verified)).resolves.toBe(
      s.GOOGLE_UNFINISHED
    );
    await s.startGoogleSignIn();
    await expect(
      s.finishGoogleSignIn(back("error=access_denied"))
    ).resolves.toBe(s.GOOGLE_UNFINISHED);
    await expect(s.finishGoogleSignIn(verified)).resolves.toBe(
      s.GOOGLE_UNFINISHED
    );
    expect(send).toHaveBeenCalledOnce();
    expect(store.size).toBe(0);
  });

  it("stays signed out when the server turns it down", async () => {
    const s = await load();
    answers = {
      "/get-session": () => refused(401, "INVALID_VERIFIER"),
      "/sign-in/social": started,
    };
    await s.startGoogleSignIn();
    await expect(
      s.finishGoogleSignIn(back("neon_auth_session_verifier=v1"))
    ).resolves.toBe(s.GOOGLE_UNFINISHED);
    expect(store.size).toBe(0);
  });

  it("says what went wrong before the browser opens", async () => {
    const s = await load();
    answers = { "/sign-in/social": () => refused(403, "INVALID_ORIGIN") };
    await expect(s.startGoogleSignIn()).resolves.toStrictEqual({
      problem: "INVALID_ORIGIN",
    });
    answers = {};
    await expect(s.startGoogleSignIn()).resolves.toStrictEqual({
      problem: expect.stringMatching(/Couldn’t reach/u),
    });
  });
});

describe("the saved session", () => {
  it("costs a signed-out reader no request", async () => {
    const s = await load();
    await expect(s.currentSession()).resolves.toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it("gets a new token when a fresh one is needed", async () => {
    store.set(COOKIE_KEY, COOKIE);
    const s = await load();
    answers = { "/token": () => tokenFor("u1") };
    await s.currentSession();
    await s.currentSession();
    expect(send).toHaveBeenCalledOnce();
    await s.currentSession({ fresh: true });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("is asked about once when several need it together", async () => {
    store.set(COOKIE_KEY, COOKIE);
    const s = await load();
    answers = { "/token": () => tokenFor("u1") };
    await Promise.all([s.currentSession(), s.currentSession()]);
    expect(send).toHaveBeenCalledOnce();
  });

  it("is kept when the server is out of reach, and announced when it's back", async () => {
    store.set(COOKIE_KEY, COOKIE);
    const s = await load();
    const changed = vi.fn();
    s.onSessionChange(changed);
    answers = { "/token": () => new Response(null, { status: 503 }) };
    await expect(s.currentSession()).rejects.toThrow("503");
    expect(store.get(COOKIE_KEY)).toBe(COOKIE);
    expect(changed).not.toHaveBeenCalled();
    answers = { "/token": () => tokenFor("u1") };
    expect((await s.currentSession())?.user.id).toBe("u1");
    expect(changed).toHaveBeenCalledOnce();
  });

  it("is forgotten when the server has ended it", async () => {
    store.set(COOKIE_KEY, COOKIE);
    const s = await load();
    const changed = vi.fn();
    s.onSessionChange(changed);
    answers = { "/token": () => refused(401, "UNAUTHORIZED") };
    await expect(s.currentSession()).resolves.toBeNull();
    expect(store.size).toBe(0);
    expect(changed).toHaveBeenCalledOnce();
  });
});

describe("signing out", () => {
  it("works without the server", async () => {
    store.set(COOKIE_KEY, COOKIE);
    const s = await load();
    await s.signOut();
    expect(store.size).toBe(0);
    await expect(s.currentSession()).resolves.toBeNull();
  });

  it("throws away a token that arrives afterwards", async () => {
    store.set(COOKIE_KEY, COOKIE);
    const s = await load();
    let arrive!: (r: Response) => void;
    answers = {
      "/sign-out": () => Response.json({}),
      "/token": () =>
        new Promise((resolve) => {
          arrive = resolve;
        }),
    };
    const pending = s.currentSession();
    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
    await s.signOut();
    arrive(tokenFor("u1"));
    await expect(pending).resolves.toBeNull();
    await expect(s.currentSession()).resolves.toBeNull();
  });
});

describe("reading the saved session", () => {
  it("doesn't count as signed out when the phone can't read it", async () => {
    store.set(COOKIE_KEY, COOKIE);
    reading = () => {
      throw new Error("keystore");
    };
    const s = await load();
    answers = { "/token": () => tokenFor("u1") };
    await expect(s.currentSession()).rejects.toThrow("keystore");
    reading = () => {};
    expect((await s.currentSession())?.user.id).toBe("u1");
  });

  it("can't undo a sign-out that finished first", async () => {
    store.set(COOKIE_KEY, COOKIE);
    const gate = Promise.withResolvers<null>();
    reading = () => gate.promise;
    const s = await load();
    answers = { "/sign-out": () => Response.json({}) };
    const early = s.currentSession();
    reading = () => {};
    await s.signOut();
    gate.resolve(null);
    await expect(early).resolves.toBeNull();
    await expect(s.currentSession()).resolves.toBeNull();
  });
});
