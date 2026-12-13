import { describe, expect, it } from "vitest";

import type { QfPost } from "../packages/core/reflections";
import {
  KEEP_S,
  createQfClient,
  createReflectionsHandler,
  parseRange,
} from "./reflections";
import type { ReflectionsDeps } from "./reflections";

const NOW = Date.UTC(2026, 11, 13);
const DAY_S = 86_400;

const post = (id: number, body: string): QfPost => ({
  author: {
    firstName: "Test",
    lastName: `Reader ${id}`,
    username: `reader${id}`,
    verified: id === 1,
  },
  body,
  createdAt: "2026-01-02T03:04:05.000Z",
  id,
});

const fourPosts = (): QfPost[] => [
  post(1, "<p>First made-up thought &amp; more.</p>"),
  post(2, "   "),
  post(3, "Second made-up thought."),
  post(4, "Third made-up thought."),
];

const setup = (overrides: Partial<ReflectionsDeps> = {}) => {
  let calls = 0;
  let now = NOW;
  const deps: ReflectionsDeps = {
    now: () => now,
    posts: async () => {
      calls += 1;
      return fourPosts();
    },
    ...overrides,
  };
  const handle = createReflectionsHandler(deps);
  return {
    calls: () => calls,
    get: (query: string) =>
      handle(new Request(`https://fn.test/?${query}`, { method: "GET" })),
    later: (ms: number) => {
      now += ms;
    },
  };
};

describe("the reflections function", () => {
  it("returns up to three reflections as plain text, kept for a day", async () => {
    const { get } = setup();
    const res = await get("surah=94&from=5&to=6");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe(`public, max-age=${KEEP_S}`);
    expect(KEEP_S).toBeLessThanOrEqual(7 * DAY_S);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const { reflections } = (await res.json()) as {
      reflections: { id: string; body: string; author: string }[];
    };
    expect(reflections.map((r) => r.id)).toStrictEqual(["1", "3", "4"]);
    expect(reflections[0]).toStrictEqual({
      author: "Test Reader 1",
      body: "First made-up thought & more.",
      createdAt: "2026-01-02T03:04:05.000Z",
      id: "1",
      url: "https://quranreflect.com/posts/1",
      verified: true,
    });
  });

  it("says when there are none", async () => {
    const { get } = setup({ posts: async () => [] });
    const res = await get("surah=1&from=1&to=1");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toStrictEqual({ reflections: [] });
  });

  it("asks Quran Foundation once for many readers, then again after a day", async () => {
    const { calls, get, later } = setup();
    await Promise.all([
      get("surah=94&from=5&to=5"),
      get("surah=94&from=5&to=5"),
    ]);
    later(1000);
    const res = await get("surah=94&from=5&to=5");
    expect(res.headers.get("Cache-Control")).toBe(
      `public, max-age=${KEEP_S - 1}`
    );
    expect(calls()).toBe(1);
    await get("surah=94&from=6&to=6");
    expect(calls()).toBe(2);
    later(KEEP_S * 1000);
    await get("surah=94&from=5&to=5");
    expect(calls()).toBe(3);
  });

  it("does not keep a failure to reach Quran Foundation", async () => {
    let up = false;
    const { get } = setup({
      posts: async () => {
        if (!up) {
          throw new Error("down");
        }
        return fourPosts();
      },
    });
    const res = await get("surah=94&from=5&to=6");
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    up = true;
    expect((await get("surah=94&from=5&to=6")).status).toBe(200);
  });

  it("refuses ranges outside a surah, and other methods", async () => {
    const { calls, get } = setup();
    for (const query of [
      "surah=115&from=1&to=1",
      "surah=0&from=1&to=1",
      "surah=1&from=1&to=8",
      "surah=1&from=0&to=1",
      "surah=1&from=3&to=2",
      "surah=1&from=1.5&to=2",
      "surah=1&from=1",
      "surah=2&from=-1&to=1",
    ]) {
      expect({ query, status: (await get(query)).status }).toStrictEqual({
        query,
        status: 400,
      });
    }
    const handle = createReflectionsHandler({
      now: () => NOW,
      posts: async () => [],
    });
    expect(
      (await handle(new Request("https://fn.test/", { method: "POST" }))).status
    ).toBe(405);
    expect(
      (await handle(new Request("https://fn.test/", { method: "OPTIONS" })))
        .status
    ).toBe(204);
    expect(calls()).toBe(0);
  });

  it("reads the last verse of a surah", () => {
    expect(
      parseRange(new URLSearchParams("surah=2&from=286&to=286"))
    ).toStrictEqual({ from: 286, surah: 2, to: 286 });
  });
});

describe("the QuranReflect client", () => {
  const config = {
    clientId: "client-1",
    clientSecret: "secret-1",
    env: "production" as const,
  };

  const fakeQf = (opts: { expireFirst?: boolean } = {}) => {
    const log: { url: string; init?: RequestInit }[] = [];
    let tokens = 0;
    let rejectedOnce = false;
    const get = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      log.push({ init, url });
      if (url.endsWith("/oauth2/token")) {
        const scope = new URLSearchParams(String(init?.body)).get("scope");
        if (scope !== "post.read") {
          return Response.json({ error: "invalid_scope" }, { status: 400 });
        }
        tokens += 1;
        return Response.json({
          access_token: `token-${tokens}`,
          expires_in: 3600,
        });
      }
      if (opts.expireFirst && !rejectedOnce) {
        rejectedOnce = true;
        return Response.json({}, { status: 401 });
      }
      return Response.json({ data: fourPosts(), total: 4 });
    }) as typeof fetch;
    return { get, log, tokens: () => tokens };
  };

  it("asks the feed for reviewed English posts on the range", async () => {
    const qf = fakeQf();
    const client = createQfClient(config, qf.get, () => NOW);
    await expect(
      client.posts({ from: 5, surah: 94, to: 6 })
    ).resolves.toHaveLength(4);
    const [token, call] = qf.log;
    expect(token?.url).toBe("https://oauth2.quran.foundation/oauth2/token");
    expect(new Headers(token?.init?.headers).get("Authorization")).toBe(
      `Basic ${btoa("client-1:secret-1")}`
    );
    const url = new URL(call?.url ?? "");
    expect(url.origin + url.pathname).toBe(
      "https://apis.quran.foundation/quran-reflect/v1/posts/feed"
    );
    expect(Object.fromEntries(url.searchParams)).toStrictEqual({
      "filter[references][0][chapterId]": "94",
      "filter[references][0][from]": "5",
      "filter[references][0][to]": "6",
      "filter[verifiedOnly]": "true",
      languages: "2",
      limit: "5",
      tab: "qdc",
    });
    const headers = new Headers(call?.init?.headers);
    expect(headers.get("x-auth-token")).toBe("token-1");
    expect(headers.get("x-client-id")).toBe("client-1");
  });

  it("reuses the token, and gets a new one once when it is refused", async () => {
    const qf = fakeQf({ expireFirst: true });
    const client = createQfClient(config, qf.get, () => NOW);
    await client.posts({ from: 1, surah: 1, to: 1 });
    await client.posts({ from: 2, surah: 1, to: 2 });
    expect(qf.tokens()).toBe(2);
  });

  it("throws when the feed fails", async () => {
    const get = (async (input: RequestInfo | URL) =>
      String(input).endsWith("/oauth2/token")
        ? Response.json({ access_token: "t", expires_in: 3600 })
        : Response.json({}, { status: 500 })) as typeof fetch;
    const client = createQfClient(config, get, () => NOW);
    await expect(client.posts({ from: 1, surah: 1, to: 1 })).rejects.toThrow(
      "500"
    );
  });
});
