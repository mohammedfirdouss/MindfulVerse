// Keeps the answer to "who is signed in" for as long as its token lasts. An
// answer asked for before the last sign-in or sign-out is thrown away, however
// late it arrives.
const REFRESH_EARLY_MS = 30_000;

/** How long a token lasts, from its own times, so a wrong clock doesn't matter.
 *  0 when it can't be read. */
export function lifetimeMs(token: string): number {
  try {
    const payload = (token.split(".")[1] ?? "")
      .replaceAll("-", "+")
      .replaceAll("_", "/");
    const { exp, iat } = JSON.parse(atob(payload)) as Record<string, unknown>;
    return typeof exp === "number" && typeof iat === "number"
      ? (exp - iat) * 1000
      : 0;
  } catch {
    return 0;
  }
}

export interface HeldSession<Session> {
  /** `fresh` asks the server even when the held answer still works. */
  current: (options?: { fresh?: boolean }) => Promise<Session | null>;
  /** Someone signed in or out, here or in another tab. */
  changed: () => void;
}

export function holdSession<Session extends { session: { token: string } }>(
  ask: () => Promise<Session | null>
): HeldSession<Session> {
  let generation = 0;
  let held: { answer: Session; from: number; until: number } | null = null;
  let asking: Promise<Session | null> | null = null;

  async function load(): Promise<Session | null> {
    const started = generation;
    let answer: Session | null = null;
    try {
      answer = await ask();
    } catch (error) {
      if (started === generation) {
        throw error;
      }
    }
    if (started !== generation) {
      return await current();
    }
    const from = Date.now();
    held = answer && {
      answer,
      from,
      until: from + lifetimeMs(answer.session.token) - REFRESH_EARLY_MS,
    };
    return answer;
  }

  async function current({ fresh = false } = {}): Promise<Session | null> {
    const now = Date.now();
    if (!fresh && held && now >= held.from && now < held.until) {
      return held.answer;
    }
    if (!asking) {
      const mine = load().finally(() => {
        if (asking === mine) {
          asking = null;
        }
      });
      asking = mine;
    }
    return await asking;
  }

  return {
    changed: () => {
      generation += 1;
      held = null;
      asking = null;
    },
    current,
  };
}
