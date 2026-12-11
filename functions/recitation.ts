// GET /?reciter=husary&surah=2: a surah's audio address and ayah and word
// timings from Quran Foundation, checked and made compact for the apps.
// Public and anonymous. Replies are kept here and by callers for at most
// 7 days, the most Quran Foundation's developer terms allow.
import {
  RECITERS,
  checkRecitation,
  reciterById,
} from "../packages/core/recitation";
import type { QfAudioFile, SurahRecitation } from "../packages/core/recitation";

const HTTP_OK = 200;
const HTTP_NO_CONTENT = 204;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_SERVER_ERROR = 500;
const HTTP_BAD_GATEWAY = 502;
const SURAH_COUNT = 114;
const MS_PER_SECOND = 1000;
export const KEEP_S = 7 * 24 * 60 * 60;
// A surah Quran Foundation has no good timings for is asked about again
// after a day.
const KEEP_MISSING_S = 24 * 60 * 60;
// Ask for a new token this long before the old one runs out.
const TOKEN_MARGIN_S = 60;
// The most surahs kept here at once (Al-Baqarah is about 150 KB).
const MAX_KEPT = 300;
const SURAH_PATTERN = /^\d{1,3}$/u;
const USER_AGENT = "MindfulVerse/1.0";
// A hung call to Quran Foundation gives up, so it isn't shared for long.
const QF_TIMEOUT_MS = 15_000;

const QF_HOSTS = {
  prelive: {
    api: "https://apis-prelive.quran.foundation",
    auth: "https://prelive-oauth2.quran.foundation",
  },
  production: {
    api: "https://apis.quran.foundation",
    auth: "https://oauth2.quran.foundation",
  },
} as const;

export interface QfConfig {
  clientId: string;
  clientSecret: string;
  env: keyof typeof QF_HOSTS;
}

export interface RecitationDeps {
  now: () => number;
  /** That surah's chapter recitation from Quran Foundation, or null if
   *  they have none. Throws when Quran Foundation can't be reached. */
  chapter: (qfReciter: number, surah: number) => Promise<QfAudioFile | null>;
  /** The number of words in each ayah of the surah. */
  wordCounts: (surah: number) => Promise<number[]>;
}

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Origin": "*",
};

const reply = (status: number, body: unknown, maxAge: number): Response =>
  Response.json(body, {
    headers: {
      ...corsHeaders,
      "Cache-Control": maxAge > 0 ? `public, max-age=${maxAge}` : "no-store",
    },
    status,
  });

const fail = (status: number, error: string, message: string): Response =>
  reply(status, { error, message }, 0);

interface Kept {
  until: number;
  value: Promise<SurahRecitation | null>;
}

/** Builds the handler with its own memory of recent surahs, so concurrent
 *  requests for one surah share a single call to Quran Foundation. */
export const createRecitationHandler = (deps: RecitationDeps) => {
  const kept = new Map<string, Kept>();

  const look = (reciter: number, surah: number): Kept => {
    const key = `${reciter}:${surah}`;
    const hit = kept.get(key);
    if (hit && hit.until > deps.now()) {
      return hit;
    }
    const value = Promise.all([
      deps.chapter(reciter, surah),
      deps.wordCounts(surah),
    ]).then(([file, counts]) =>
      file ? checkRecitation(surah, file, counts) : null
    );
    const entry: Kept = { until: deps.now() + KEEP_S * MS_PER_SECOND, value };
    kept.delete(key);
    kept.set(key, entry);
    // Oldest first: drop it once there are too many.
    if (kept.size > MAX_KEPT) {
      const oldest = kept.keys().next().value;
      if (oldest !== undefined) {
        kept.delete(oldest);
      }
    }
    // A missing surah is asked about again sooner; when Quran Foundation
    // can't be reached, ask again next time.
    value
      .then((found) => {
        if (!found) {
          entry.until = deps.now() + KEEP_MISSING_S * MS_PER_SECOND;
        }
      })
      .catch(() => kept.delete(key));
    return entry;
  };

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") {
      return new Response(null, {
        headers: corsHeaders,
        status: HTTP_NO_CONTENT,
      });
    }
    if (req.method !== "GET") {
      return fail(HTTP_METHOD_NOT_ALLOWED, "method_not_allowed", "Use GET.");
    }
    const params = new URL(req.url).searchParams;
    const reciter = reciterById(params.get("reciter") ?? "");
    const raw = params.get("surah") ?? "";
    const surah = Number(raw);
    if (
      !(reciter && SURAH_PATTERN.test(raw)) ||
      surah < 1 ||
      surah > SURAH_COUNT
    ) {
      return fail(
        HTTP_BAD_REQUEST,
        "invalid_request",
        `Pass ?reciter= (${RECITERS.map((r) => r.id).join(", ")}) and ?surah= from 1 to 114.`
      );
    }
    const entry = look(reciter.qf, surah);
    let found: SurahRecitation | null;
    try {
      found = await entry.value;
    } catch {
      return fail(
        HTTP_BAD_GATEWAY,
        "upstream_error",
        "Could not reach Quran Foundation. Try again shortly."
      );
    }
    const maxAge = Math.max(
      0,
      Math.floor((entry.until - deps.now()) / MS_PER_SECOND)
    );
    return found
      ? reply(HTTP_OK, found, maxAge)
      : reply(
          HTTP_NOT_FOUND,
          {
            error: "not_available",
            message: "No recitation for this surah yet.",
          },
          maxAge
        );
  };
};

interface Token {
  value: string;
  until: number;
}

/** Talks to Quran Foundation's Content API with a client credentials token,
 *  kept until shortly before it runs out. The secret never leaves here. */
export const createQfClient = (
  config: QfConfig,
  get: typeof fetch = fetch,
  now: () => number = Date.now
) => {
  const hosts = QF_HOSTS[config.env];
  let token: Promise<Token> | null = null;

  const askToken = async (scope: string): Promise<Response> =>
    get(`${hosts.auth}/oauth2/token`, {
      body: new URLSearchParams({ grant_type: "client_credentials", scope }),
      headers: {
        Authorization: `Basic ${btoa(`${config.clientId}:${config.clientSecret}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": USER_AGENT,
      },
      method: "POST",
      signal: AbortSignal.timeout(QF_TIMEOUT_MS),
    });

  const newToken = async (): Promise<Token> => {
    // Newer credentials hold granular scopes; older ones hold "content".
    let res = await askToken("content.audio.read");
    if (res.status === HTTP_BAD_REQUEST) {
      res = await askToken("content");
    }
    if (!res.ok) {
      throw new Error(`Quran Foundation token request failed: ${res.status}`);
    }
    const body = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!body.access_token) {
      throw new Error("Quran Foundation gave no token");
    }
    const lifeS = Math.max(0, (body.expires_in ?? 0) - TOKEN_MARGIN_S);
    return { until: now() + lifeS * MS_PER_SECOND, value: body.access_token };
  };

  const currentToken = async (): Promise<string> => {
    const held = token ? await token.catch(() => null) : null;
    if (held && held.until > now()) {
      return held.value;
    }
    token = newToken();
    return (await token).value;
  };

  const chapter = async (
    qfReciter: number,
    surah: number
  ): Promise<QfAudioFile | null> => {
    const url = `${hosts.api}/content/api/v4/chapter_recitations/${qfReciter}/${surah}?segments=true`;
    const call = async () =>
      get(url, {
        headers: {
          "User-Agent": USER_AGENT,
          "x-auth-token": await currentToken(),
          "x-client-id": config.clientId,
        },
        signal: AbortSignal.timeout(QF_TIMEOUT_MS),
      });
    let res = await call();
    if (res.status === HTTP_UNAUTHORIZED) {
      token = null;
      res = await call();
    }
    if (res.status === HTTP_NOT_FOUND) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`Quran Foundation chapter request failed: ${res.status}`);
    }
    const body = (await res.json()) as { audio_file?: QfAudioFile };
    return body.audio_file ?? null;
  };

  return { chapter };
};

// The Arabic text the apps show, so word numbers are checked against the
// same words. Server to server, as daily-verse does.
const DATA_ORIGIN = "https://mindfulverse.vercel.app";
const counts = new Map<number, Promise<number[]>>();

const wordCounts = (surah: number): Promise<number[]> => {
  const known = counts.get(surah);
  if (known) {
    return known;
  }
  const pending = (async () => {
    const res = await fetch(`${DATA_ORIGIN}/data/quran/${surah}.json`);
    if (!res.ok) {
      throw new Error(`surah ${surah} text: ${res.status}`);
    }
    const ayahs = (await res.json()) as { arabic: string }[];
    return ayahs.map(
      ({ arabic }) => arabic.split(/\s+/u).filter((w) => w && w !== "۞").length
    );
  })();
  counts.set(surah, pending);
  pending.catch(() => counts.delete(surah));
  return pending;
};

const qfEnv = (value: string | undefined): QfConfig["env"] =>
  value === "production" ? "production" : "prelive";

let handler: ((req: Request) => Promise<Response>) | null = null;

export default {
  fetch: async (req: Request): Promise<Response> => {
    try {
      if (!handler) {
        const { QF_CLIENT_ID, QF_CLIENT_SECRET, QF_ENV } = process.env;
        if (!(QF_CLIENT_ID && QF_CLIENT_SECRET)) {
          throw new Error("QF_CLIENT_ID and QF_CLIENT_SECRET must be set");
        }
        const qf = createQfClient({
          clientId: QF_CLIENT_ID,
          clientSecret: QF_CLIENT_SECRET,
          env: qfEnv(QF_ENV),
        });
        handler = createRecitationHandler({
          chapter: qf.chapter,
          now: () => Date.now(),
          wordCounts,
        });
      }
      return await handler(req);
    } catch (error) {
      // The message only: a request error could carry headers.
      console.error(
        "recitation: failed",
        error instanceof Error ? error.message : "unknown error"
      );
      return fail(
        HTTP_SERVER_ERROR,
        "server_error",
        "Something went wrong. Try again shortly."
      );
    }
  },
};
