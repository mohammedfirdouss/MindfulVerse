import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { holdSession, lifetimeMs } from "./heldSession";

const MINUTE = 60_000;
const jwt = (claims: object) => `h.${btoa(JSON.stringify(claims))}.s`;
const as = (who: string) => ({
  session: { token: jwt({ exp: 900, iat: 0, sub: who }) },
  who,
});
type Answer = ReturnType<typeof as> | null;

/** A server whose answers arrive when the test says so. */
function slowServer() {
  const asked: {
    reject: (error: Error) => void;
    resolve: (answer: Answer) => void;
  }[] = [];
  const held = holdSession<NonNullable<Answer>>(
    () =>
      // oxlint-disable-next-line promise/avoid-new -- the test settles it later
      new Promise((resolve, reject) => {
        asked.push({ reject, resolve });
      })
  );
  return { asked, held };
}

describe(holdSession, () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks once while the token lasts, and again when asked for a new one", async () => {
    const ask = vi.fn<() => Promise<Answer>>(async () => as("A"));
    const held = holdSession(ask);
    await Promise.all([held.current(), held.current()]);
    vi.advanceTimersByTime(14 * MINUTE);
    await held.current();
    expect(ask).toHaveBeenCalledOnce();
    await held.current({ fresh: true });
    expect(ask).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(15 * MINUTE);
    await held.current();
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it("throws away an answer from before a sign-out", async () => {
    const { asked, held } = slowServer();
    const before = held.current();
    held.changed();
    asked[0]?.resolve(as("A"));
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    asked[1]?.resolve(null);
    await expect(before).resolves.toBeNull();
  });

  it("keeps the new person when the old answer arrives last", async () => {
    const { asked, held } = slowServer();
    const before = held.current();
    held.changed();
    const after = held.current();
    asked[1]?.resolve(as("B"));
    await expect(after).resolves.toMatchObject({ who: "B" });
    asked[0]?.resolve(as("A"));
    await expect(before).resolves.toMatchObject({ who: "B" });
    await expect(held.current()).resolves.toMatchObject({ who: "B" });
    expect(asked).toHaveLength(2);
  });

  it("passes on a failure and asks again next time", async () => {
    const { asked, held } = slowServer();
    const failed = held.current();
    asked[0]?.reject(new Error("down"));
    await expect(failed).rejects.toThrow("down");
    const next = held.current();
    asked[1]?.resolve(as("A"));
    await expect(next).resolves.toMatchObject({ who: "A" });
  });
});

describe(lifetimeMs, () => {
  it("is 0 for a token it can't read", () => {
    expect(lifetimeMs(jwt({ exp: 900, iat: 0 }))).toBe(15 * MINUTE);
    for (const token of ["", "opaque", "a.b.c", jwt({ exp: 900 })]) {
      expect(lifetimeMs(token)).toBe(0);
    }
  });
});
