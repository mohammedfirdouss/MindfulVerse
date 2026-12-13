// GET /?surah=94&from=5&to=6: a few reflections other readers wrote on
// those verses, from QuranReflect through Quran Foundation, as plain text.
// Only posts QuranReflect promoted or its moderators reviewed, in English.
// Public and anonymous. Replies are kept here and by callers for a day,
// well inside the 7 days Quran Foundation's developer terms allow.
import {
  REFLECTIONS_SHOWN,
  reflectionFromPost,
} from "../packages/core/reflections";
import type { QfPost, Reflection } from "../packages/core/reflections";
import { ayahCount } from "../packages/core/surahNames";
import {
  createQfGet,
  fail,
  notGet,
  qfConfigFromEnv,
  reply,
} from "./quran-foundation";
import type { QfConfig } from "./quran-foundation";

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_SERVER_ERROR = 500;
const HTTP_BAD_GATEWAY = 502;
const MS_PER_SECOND = 1000;
export const KEEP_S = 24 * 60 * 60;
// The most verse ranges kept here at once; each is a few KB.
const MAX_KEPT = 2000;
const NUMBER_PATTERN = /^\d{1,3}$/u;
const ENGLISH = 2;
// Asked for a few more than shown, so a post with no text leaves no gap.
const ASKED = REFLECTIONS_SHOWN + 2;

export interface VerseRange {
  surah: number;
  from: number;
  to: number;
}

export interface ReflectionsDeps {
  now: () => number;
  /** QuranReflect's posts on the range. Throws when Quran Foundation can't
   *  be reached. */
  posts: (range: VerseRange) => Promise<QfPost[]>;
}

/** The range asked for, or null unless it is within one surah. */
export function parseRange(params: URLSearchParams): VerseRange | null {
  const [surah, from, to] = ["surah", "from", "to"].map((name) => {
    const raw = params.get(name) ?? "";
    return NUMBER_PATTERN.test(raw) ? Number(raw) : 0;
  }) as [number, number, number];
  const count = ayahCount(surah);
  return count !== undefined && from >= 1 && from <= to && to <= count
    ? { from, surah, to }
    : null;
}

interface Kept {
  until: number;
  value: Promise<Reflection[]>;
}

/** Builds the handler with its own memory of recent ranges, so concurrent
 *  requests for one range share a single call to Quran Foundation. */
export const createReflectionsHandler = (deps: ReflectionsDeps) => {
  const kept = new Map<string, Kept>();

  const look = (range: VerseRange): Kept => {
    const key = `${range.surah}:${range.from}-${range.to}`;
    const hit = kept.get(key);
    if (hit && hit.until > deps.now()) {
      return hit;
    }
    const value = deps.posts(range).then((posts) =>
      posts
        .map(reflectionFromPost)
        .filter((r): r is Reflection => r !== null)
        .slice(0, REFLECTIONS_SHOWN)
    );
    const entry: Kept = { until: deps.now() + KEEP_S * MS_PER_SECOND, value };
    kept.delete(key);
    kept.set(key, entry);
    if (kept.size > MAX_KEPT) {
      const oldest = kept.keys().next().value;
      if (oldest !== undefined) {
        kept.delete(oldest);
      }
    }
    value.catch(() => kept.delete(key));
    return entry;
  };

  return async (req: Request): Promise<Response> => {
    const other = notGet(req);
    if (other) {
      return other;
    }
    const range = parseRange(new URL(req.url).searchParams);
    if (!range) {
      return fail(
        HTTP_BAD_REQUEST,
        "invalid_request",
        "Pass ?surah= from 1 to 114 and ?from= and ?to= verses within it."
      );
    }
    const entry = look(range);
    let reflections: Reflection[];
    try {
      reflections = await entry.value;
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
    return reply(HTTP_OK, { reflections }, maxAge);
  };
};

/** Talks to Quran Foundation's QuranReflect feed. */
export const createQfClient = (
  config: QfConfig,
  get: typeof fetch = fetch,
  now: () => number = Date.now
) => {
  const qf = createQfGet(config, ["post.read"], get, now);

  const posts = async ({ surah, from, to }: VerseRange): Promise<QfPost[]> => {
    const query = new URLSearchParams({
      "filter[references][0][chapterId]": String(surah),
      "filter[references][0][from]": String(from),
      "filter[references][0][to]": String(to),
      "filter[verifiedOnly]": "true",
      languages: String(ENGLISH),
      limit: String(ASKED),
      tab: "qdc",
    });
    const res = await qf(`/quran-reflect/v1/posts/feed?${query}`);
    if (!res.ok) {
      throw new Error(`Quran Foundation feed request failed: ${res.status}`);
    }
    const body = (await res.json()) as { data?: unknown };
    return Array.isArray(body.data) ? (body.data as QfPost[]) : [];
  };

  return { posts };
};

let handler: ((req: Request) => Promise<Response>) | null = null;

export default {
  fetch: async (req: Request): Promise<Response> => {
    try {
      if (!handler) {
        const qf = createQfClient(qfConfigFromEnv());
        handler = createReflectionsHandler({
          now: () => Date.now(),
          posts: qf.posts,
        });
      }
      return await handler(req);
    } catch (error) {
      // The message only: a request error could carry headers.
      console.error(
        "reflections: failed",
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
