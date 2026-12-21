import { describe, expect, it } from "vitest";

import type { QfAudioFile } from "../packages/core/recitation";
import { KEEP_S, createQfClient, createRecitationHandler } from "./recitation";
import type { RecitationDeps } from "./recitation";

const AUDIO =
  "https://download.quranicaudio.com/qdc/khalil_al_husary/murattal/1.mp3";
const NOW = Date.UTC(2026, 11, 11);
const DAY_S = 86_400;

// Al-Fatihah's first two ayahs, as Quran Foundation gives them.
const fatihah = (): QfAudioFile => ({
  audio_url: AUDIO,
  timestamps: [
    {
      segments: [
        [1, 0, 540],
        [2, 540, 1350],
        [3, 1350, 2356],
        [4, 2356, 4810],
      ],
      timestamp_from: 0,
      timestamp_to: 5220,
      verse_key: "1:1",
    },
    {
      segments: [[1, 5220, 6690], [2, 6690, 7570], [0]],
      timestamp_from: 5220,
      timestamp_to: 11_570,
      verse_key: "1:2",
    },
  ],
});

const setup = (overrides: Partial<RecitationDeps> = {}) => {
  let calls = 0;
  let now = NOW;
  const deps: RecitationDeps = {
    chapter: async () => {
      calls += 1;
      return fatihah();
    },
    now: () => now,
    wordCounts: async () => [4, 4],
    ...overrides,
  };
  const handle = createRecitationHandler(deps);
  return {
    calls: () => calls,
    get: (query: string) =>
      handle(new Request(`https://fn.test/?${query}`, { method: "GET" })),
    later: (ms: number) => {
      now += ms;
    },
  };
};

describe("the recitation function", () => {
  it("returns the audio and compact timings, kept for 7 days", async () => {
    const { get } = setup();
    const res = await get("reciter=husary&surah=1");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe(`public, max-age=${KEEP_S}`);
    expect(KEEP_S).toBeLessThanOrEqual(7 * DAY_S);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    await expect(res.json()).resolves.toStrictEqual({
      audio: AUDIO,
      ayahs: [
        [
          0,
          5220,
          [
            [1, 0, 540],
            [2, 540, 1350],
            [3, 1350, 2356],
            [4, 2356, 4810],
          ],
        ],
        [
          5220,
          11_570,
          [
            [1, 0, 1470],
            [2, 1470, 2350],
          ],
        ],
      ],
    });
  });

  it("asks Quran Foundation once for many readers, then again after 7 days", async () => {
    const { calls, get, later } = setup();
    await Promise.all([
      get("reciter=husary&surah=1"),
      get("reciter=husary&surah=1"),
    ]);
    const second = await get("reciter=husary&surah=1");
    expect(calls()).toBe(1);
    later(KEEP_S * 1000 - 60_000);
    expect(second.status).toBe(200);
    expect(
      (await get("reciter=husary&surah=1")).headers.get("Cache-Control")
    ).toBe("public, max-age=60");
    later(60_000);
    await get("reciter=husary&surah=1");
    expect(calls()).toBe(2);
  });

  it("says not available when the ayahs overlap", async () => {
    const file = fatihah();
    const second = file.timestamps?.[1];
    if (second) {
      second.timestamp_from = 4000;
    }
    const { get } = setup({ chapter: async () => file });
    const res = await get("reciter=husary&surah=1");
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("not_available");
    expect(res.headers.get("Cache-Control")).toBe(`public, max-age=${DAY_S}`);
  });

  it("says not available when a word falls outside its ayah", async () => {
    const file = fatihah();
    const first = file.timestamps?.[0];
    if (first) {
      first.segments = [[1, 0, 9000]];
    }
    const { get } = setup({ chapter: async () => file });
    expect((await get("reciter=husary&surah=1")).status).toBe(404);
  });

  it("says not available when words are recited impossibly fast", async () => {
    const { get } = setup({ wordCounts: async () => [4, 40] });
    expect((await get("reciter=husary&surah=1")).status).toBe(404);
  });

  it("says not available for audio from anywhere but Quran Foundation", async () => {
    const { get } = setup({
      chapter: async () => ({
        ...fatihah(),
        audio_url: "https://example.com/1.mp3",
      }),
    });
    expect((await get("reciter=husary&surah=1")).status).toBe(404);
  });

  it("keeps an ayah's timing but no words when its word numbers run past its end", async () => {
    const { get } = setup({ wordCounts: async () => [3, 4] });
    const body = await (await get("reciter=husary&surah=1")).json();
    expect(body.ayahs[0]).toStrictEqual([0, 5220, []]);
  });

  it("does not keep a failure to reach Quran Foundation", async () => {
    let up = false;
    const { get } = setup({
      chapter: async () => {
        if (!up) {
          throw new Error("down");
        }
        return fatihah();
      },
    });
    const res = await get("reciter=husary&surah=1");
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    up = true;
    expect((await get("reciter=husary&surah=1")).status).toBe(200);
  });

  it("refuses unknown reciters, surahs and methods", async () => {
    const { calls, get } = setup();
    for (const query of [
      "reciter=abdulbasit&surah=1",
      "reciter=husary&surah=115",
      "reciter=husary&surah=0",
      "reciter=husary&surah=1.5",
      "reciter=husary",
    ]) {
      expect((await get(query)).status).toBe(400);
    }
    const handle = createRecitationHandler({
      chapter: async () => fatihah(),
      now: () => NOW,
      wordCounts: async () => [4, 4],
    });
    expect(
      (await handle(new Request("https://fn.test/", { method: "POST" }))).status
    ).toBe(405);
    expect(calls()).toBe(0);
  });
});

describe("the Quran Foundation client", () => {
  const config = {
    clientId: "client-1",
    clientSecret: "secret-1",
    env: "production" as const,
  };

  const fakeQf = (opts: { granular?: boolean; expireFirst?: boolean } = {}) => {
    const log: { url: string; init?: RequestInit }[] = [];
    let tokens = 0;
    let rejectedOnce = false;
    const get = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      log.push({ init, url });
      if (url.endsWith("/oauth2/token")) {
        const scope = new URLSearchParams(String(init?.body)).get("scope");
        const allowed =
          opts.granular === false ? "content" : "content.audio.read";
        if (scope !== allowed) {
          return Response.json({ error: "invalid_scope" }, { status: 400 });
        }
        tokens += 1;
        return Response.json({
          access_token: `token-${tokens}`,
          expires_in: 3600,
        });
      }
      const headers = new Headers(init?.headers);
      if (opts.expireFirst && !rejectedOnce) {
        rejectedOnce = true;
        return Response.json({}, { status: 401 });
      }
      if (url.includes("/chapter_recitations/6/999")) {
        return Response.json({}, { status: 404 });
      }
      return Response.json({
        audio_file: fatihah(),
        token: headers.get("x-auth-token"),
      });
    }) as typeof fetch;
    return { get, log, tokens: () => tokens };
  };

  it("gets a token with the client's credentials and sends both headers", async () => {
    const qf = fakeQf();
    const client = createQfClient(config, qf.get, () => NOW);
    const file = await client.chapter(6, 1);
    expect(file?.audio_url).toBe(AUDIO);
    const [token, call] = qf.log;
    expect(token?.url).toBe("https://oauth2.quran.foundation/oauth2/token");
    expect(new Headers(token?.init?.headers).get("Authorization")).toBe(
      `Basic ${btoa("client-1:secret-1")}`
    );
    expect(call?.url).toBe(
      "https://apis.quran.foundation/content/api/v4/chapter_recitations/6/1?segments=true"
    );
    const headers = new Headers(call?.init?.headers);
    expect(headers.get("x-auth-token")).toBe("token-1");
    expect(headers.get("x-client-id")).toBe("client-1");
  });

  it("reuses the token until shortly before it runs out", async () => {
    const qf = fakeQf();
    let now = NOW;
    const client = createQfClient(config, qf.get, () => now);
    await client.chapter(6, 1);
    await client.chapter(6, 2);
    expect(qf.tokens()).toBe(1);
    now += 3600 * 1000;
    await client.chapter(6, 3);
    expect(qf.tokens()).toBe(2);
  });

  it("falls back to the older content scope", async () => {
    const qf = fakeQf({ granular: false });
    const client = createQfClient(config, qf.get, () => NOW);
    expect((await client.chapter(6, 1))?.audio_url).toBe(AUDIO);
  });

  it("gets a new token once when one is refused", async () => {
    const qf = fakeQf({ expireFirst: true });
    const client = createQfClient(config, qf.get, () => NOW);
    expect((await client.chapter(6, 1))?.audio_url).toBe(AUDIO);
    expect(qf.tokens()).toBe(2);
  });

  it("gives null for a surah Quran Foundation doesn't have", async () => {
    const client = createQfClient(config, fakeQf().get, () => NOW);
    await expect(client.chapter(6, 999)).resolves.toBeNull();
  });

  it("uses prelive unless told production", async () => {
    const qf = fakeQf();
    const client = createQfClient(
      { ...config, env: "prelive" },
      qf.get,
      () => NOW
    );
    await client.chapter(6, 1);
    expect(qf.log.map((l) => new URL(l.url).host)).toStrictEqual([
      "prelive-oauth2.quran.foundation",
      "apis-prelive.quran.foundation",
    ]);
  });
});
