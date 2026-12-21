import { describe, expect, it } from "vitest";

import { isFresh, readToken } from "./sessionToken";

const MINUTE = 60_000;

const jwt = (claims: object) => {
  const bytes = new TextEncoder().encode(JSON.stringify(claims));
  const payload = btoa(String.fromCodePoint(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
  return `h.${payload}.s`;
};

describe(readToken, () => {
  it("reads the person, including a name in Arabic", () => {
    const { user } = readToken(
      jwt({ email: "a@b.co", exp: 900, iat: 0, name: "مريم", sub: "u1" }),
      0
    );
    expect(user).toStrictEqual({ email: "a@b.co", id: "u1", name: "مريم" });
  });

  it("goes by how long the token lasts, not by the phone's clock", () => {
    const yearsAhead = 2_000_000_000_000;
    const held = readToken(jwt({ exp: 900, iat: 0, sub: "u1" }), yearsAhead);
    expect(isFresh(held, yearsAhead + 12 * MINUTE)).toBeTruthy();
    expect(isFresh(held, yearsAhead + 13 * MINUTE)).toBeFalsy();
  });

  it("replaces the token when the clock was set back", () => {
    const held = readToken(jwt({ exp: 900, iat: 0, sub: "u1" }), MINUTE);
    expect(isFresh(held, 0)).toBeFalsy();
  });

  it("refuses a token without a person or times", () => {
    expect(() => readToken(jwt({ sub: "u1" }), 0)).toThrow(/missing/u);
    expect(() => readToken(jwt({ exp: 900, iat: 0 }), 0)).toThrow(/missing/u);
  });
});
