import { afterEach, describe, expect, it, vi } from "vitest";

import { neonBackend } from "./neon";

vi.mock(import("../env"), () => ({
  NEON_AUTH_BASE_URL: "https://auth.test",
  NEON_BRANCH_ID: "br-1",
  NEON_DATA_API_URL: "https://data.test/rest/v1",
  NEON_FUNCTION_HOST_SUFFIX: ".fn.test",
}));
const reader = vi.hoisted(() => ({ signedIn: true }));
vi.mock(
  import("../session"),
  () =>
    ({
      NOT_SET_UP: "not set up",
      anonymousToken: async () => "anyone",
      currentSession: async () =>
        reader.signedIn ? { token: "reader", user: { id: "u1" } } : null,
    }) as never
);

const send = vi.fn(
  async (_url: string | URL, _init: RequestInit) => new Response("[]")
);
vi.stubGlobal("fetch", send);
const sentAs = () =>
  new Headers(send.mock.calls[0]?.[1].headers).get("authorization");

afterEach(() => {
  send.mockClear();
  reader.signedIn = true;
});

describe("the Android app's requests to Neon", () => {
  it("go out as the signed-in reader", async () => {
    await (await neonBackend.database()).from("progress").select("visits");
    expect(sentAs()).toBe("Bearer reader");
  });

  it("go out as anyone when nobody is signed in", async () => {
    reader.signedIn = false;
    await (await neonBackend.database()).from("circles").select("code");
    expect(sentAs()).toBe("Bearer anyone");
  });

  it("never carry the reader's token for anonymous counts", async () => {
    await neonBackend.insertAnonymously("surah_feelings", { surah: 112 });
    expect(sentAs()).toBe("Bearer anyone");
  });

  it("reach a server function by its Neon name, only when signed in", async () => {
    await expect(neonBackend.invoke("delete-account")).resolves.toStrictEqual({
      error: null,
    });
    expect(String(send.mock.calls[0]?.[0])).toBe(
      "https://br-1-deleteaccount.fn.test"
    );
    send.mockClear();
    reader.signedIn = false;
    expect((await neonBackend.invoke("delete-account")).error).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });
});
