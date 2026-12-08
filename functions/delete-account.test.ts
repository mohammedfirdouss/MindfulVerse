import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it } from "vitest";

import { handleDeleteAccount, userIdFromToken } from "./delete-account";
import type { DeleteDeps } from "./delete-account";

const URL_ = "https://fn.example/delete-account";

function deps(over: Partial<DeleteDeps> = {}) {
  const deleted: string[] = [];
  const d: DeleteDeps = {
    deleteUser: async (id) => {
      deleted.push(id);
    },
    userIdFor: async (token) => (token === "good-token" ? "user-1" : null),
    ...over,
  };
  return { d, deleted };
}

const post = (auth?: string) =>
  new Request(URL_, {
    headers: auth ? { Authorization: auth } : {},
    method: "POST",
  });

describe(handleDeleteAccount, () => {
  it("deletes only the account behind the caller's own token", async () => {
    const { d, deleted } = deps();
    const res = await handleDeleteAccount(post("Bearer good-token"), d);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toStrictEqual({ deleted: true });
    expect(deleted).toStrictEqual(["user-1"]);
  });

  it("refuses without a token, with a bad token, or when the check fails", async () => {
    for (const auth of [undefined, "Basic abc", "Bearer bad-token"]) {
      const { d, deleted } = deps();
      const res = await handleDeleteAccount(post(auth), d);
      expect(res.status).toBe(401);
      expect(deleted).toStrictEqual([]);
    }
    const { d, deleted } = deps({
      userIdFor: () => Promise.reject(new Error("down")),
    });
    expect(
      (await handleDeleteAccount(post("Bearer good-token"), d)).status
    ).toBe(401);
    expect(deleted).toStrictEqual([]);
  });

  it("says so when the delete fails", async () => {
    const { d } = deps({
      deleteUser: () => Promise.reject(new Error("refused")),
    });
    const res = await handleDeleteAccount(post("Bearer good-token"), d);
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("delete_failed");
  });

  it("only accepts POST, and answers the browser's preflight", async () => {
    const { d, deleted } = deps();
    const get = await handleDeleteAccount(
      new Request(URL_, { headers: { Authorization: "Bearer good-token" } }),
      d
    );
    expect(get.status).toBe(405);
    const pre = await handleDeleteAccount(
      new Request(URL_, { method: "OPTIONS" }),
      d
    );
    expect(pre.status).toBe(204);
    expect(pre.headers.get("Access-Control-Allow-Headers")).toContain(
      "Authorization"
    );
    expect(deleted).toStrictEqual([]);
  });
});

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
