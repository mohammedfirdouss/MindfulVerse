import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it } from "vitest";

import { userIdFromToken } from "./host";

describe(userIdFromToken, () => {
  const AUTH_URL = "https://auth.example/db/auth";
  const ORIGIN = "https://auth.example";

  async function setUp() {
    const ours = await generateKeyPair("EdDSA");
    const theirs = await generateKeyPair("EdDSA");
    const getKey = createLocalJWKSet({
      keys: [await exportJWK(ours.publicKey)],
    });
    const sign = async (
      over: {
        aud?: string;
        exp?: string;
        iat?: string;
        iss?: string;
        role?: string;
      } = {},
      key = ours.privateKey
    ) =>
      await new SignJWT({ role: over.role ?? "authenticated" })
        .setProtectedHeader({ alg: "EdDSA" })
        .setSubject("user-1")
        .setIssuer(over.iss ?? ORIGIN)
        .setAudience(over.aud ?? ORIGIN)
        .setIssuedAt(over.iat ?? "0s")
        .setExpirationTime(over.exp ?? "15m")
        .sign(key);
    return { getKey, sign, theirs };
  }

  it("gives the id in a signed-in reader's token", async () => {
    const { getKey, sign } = await setUp();
    await expect(userIdFromToken(await sign(), getKey, AUTH_URL)).resolves.toBe(
      "user-1"
    );
  });

  it("gives nothing for a signed-out visitor's token", async () => {
    const { getKey, sign } = await setUp();
    await expect(
      userIdFromToken(await sign({ role: "anonymous" }), getKey, AUTH_URL)
    ).resolves.toBeNull();
  });

  it("refuses an old, forged or foreign token", async () => {
    const { getKey, sign, theirs } = await setUp();
    const refused = [
      [await sign({ exp: "-1m" }), /"exp"/u],
      [await sign({ iat: "-2m" }), /"iat"/u],
      [await sign({}, theirs.privateKey), /signature/u],
      [await sign({ iss: "https://other.example" }), /"iss"/u],
      [await sign({ aud: "https://other.example" }), /"aud"/u],
    ] as const;
    for (const [token, reason] of refused) {
      await expect(userIdFromToken(token, getKey, AUTH_URL)).rejects.toThrow(
        reason
      );
    }
  });
});
