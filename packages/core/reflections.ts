// What other readers reflected on a verse, from QuranReflect. Fetched at run
// time through our `reflections` server function, which asks Quran
// Foundation; reflections are never bundled or stored.

/** One reflection, as the reflections function returns it. */
export interface Reflection {
  id: string;
  /** Plain text, paragraphs split by blank lines. */
  body: string;
  author: string;
  verified: boolean;
  createdAt: string;
  url: string;
}

export const REFLECTIONS_HEADING = "Reflections from others";
export const REFLECTIONS_OPEN = "See what others reflected";
export const REFLECTIONS_LOADING = "Opening…";
export const REFLECTIONS_EMPTY = "No reflections on this verse yet";
export const REFLECTIONS_FAILED =
  "Reflections could not load just now. Please try again.";
export const REFLECTIONS_RETRY = "Try again";
export const REFLECTIONS_CREDIT = "From QuranReflect";
export const READ_ON_QURANREFLECT = "Read on QuranReflect";
export const REFLECTIONS_MORE = "See more on QuranReflect";
export const REFLECTIONS_ELSEWHERE = "See reflections on QuranReflect";

export const REFLECTIONS_SHOWN = 3;
// Longer reflections are cut here; each links to the whole one.
export const REFLECTION_CLAMP_CHARS = 420;

const POST_URL = "https://quranreflect.com/posts/";
const POST_ID = /^\d{1,20}$/u;

/** A QuranReflect post, as much of it as we read. */
export interface QfPost {
  id?: unknown;
  body?: unknown;
  createdAt?: unknown;
  author?: {
    username?: unknown;
    firstName?: unknown;
    lastName?: unknown;
    verified?: unknown;
  } | null;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  hellip: "…",
  ldquo: "“",
  lsquo: "‘",
  lt: "<",
  mdash: "—",
  nbsp: " ",
  ndash: "–",
  quot: '"',
  rdquo: "”",
  rsquo: "’",
};

const decode = (text: string): string =>
  text.replaceAll(/&(#x[\da-f]+|#\d+|[a-z]+);/giu, (whole, name: string) => {
    if (name.startsWith("#")) {
      const code = Number(name.slice(1).replace(/^x/iu, "0x"));
      return code > 0 && code <= 0x10_ff_ff
        ? String.fromCodePoint(code)
        : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });

/** A post's body as plain text: tags dropped, line breaks kept, entities
 *  read, at most one blank line between paragraphs. */
export function plainText(body: string): string {
  const text = body
    .replaceAll(/<br\s*\/?>/giu, "\n")
    .replaceAll(/<\/(p|div|li|h\d)>/giu, "\n\n")
    .replaceAll(/<[a-z/!][^<>]*>/giu, "");
  return decode(text)
    .split(/\r\n?|\n/u)
    .map((line) => line.trimEnd())
    .join("\n")
    .replaceAll(/\n{3,}/gu, "\n\n")
    .trim();
}

const nonEmpty = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const authorName = (author: QfPost["author"]): string => {
  const full = [nonEmpty(author?.firstName), nonEmpty(author?.lastName)]
    .filter(Boolean)
    .join(" ");
  return full || nonEmpty(author?.username) || "A QuranReflect reader";
};

/** The reflection in our shape, or null when the post has no id or text. */
export function reflectionFromPost(post: QfPost): Reflection | null {
  const id =
    typeof post.id === "number" || typeof post.id === "string"
      ? String(post.id)
      : "";
  const body = typeof post.body === "string" ? plainText(post.body) : "";
  if (!(POST_ID.test(id) && body)) {
    return null;
  }
  return {
    author: authorName(post.author),
    body,
    createdAt: typeof post.createdAt === "string" ? post.createdAt : "",
    id,
    url: `${POST_URL}${id}`,
    verified: post.author?.verified === true,
  };
}

const isReflection = (r: unknown): r is Reflection => {
  const x = r as Partial<Reflection> | null;
  return (
    x !== null &&
    typeof x === "object" &&
    typeof x.id === "string" &&
    POST_ID.test(x.id) &&
    typeof x.body === "string" &&
    typeof x.author === "string" &&
    typeof x.verified === "boolean" &&
    typeof x.createdAt === "string" &&
    x.url === `${POST_URL}${x.id}`
  );
};

/** Checks a reply from the reflections function before the app trusts it. */
export function parseReflections(json: unknown): Reflection[] {
  const list = (json as { reflections?: unknown } | null)?.reflections;
  if (!(Array.isArray(list) && list.every(isReflection))) {
    throw new TypeError("Unexpected reflections reply");
  }
  return list.slice(0, REFLECTIONS_SHOWN);
}

/** The reflection's paragraphs, cut at a word near `limit` characters. */
export function clampReflection(
  body: string,
  limit: number = REFLECTION_CLAMP_CHARS
): string[] {
  let text = body;
  if (body.length > limit) {
    const cut = body.slice(0, limit);
    const space = cut.search(/\s\S*$/u);
    text = `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
  }
  return text
    .split(/\n{2,}/u)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** QuranReflect's page of reflections on the verse or range. */
export const verseReflectionsUrl = (
  surah: number,
  from: number,
  to: number = from
): string =>
  `https://quranreflect.com/?filters=${surah}%3A${from}${to > from ? `-${to}` : ""}`;

/** The verse range the reflections function is asked about. */
export const reflectionsQuery = (
  surah: number,
  from: number,
  to: number = from
): string => `?surah=${surah}&from=${from}&to=${to}`;

/** fetch, as far as loading reflections needs it. */
export type ReflectionsGet = (
  url: string
) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

const loaded = new Map<string, Promise<Reflection[]>>();

/** A verse's reflections from the function at `base`, kept for the session.
 *  Throws when they can't be loaded; a failure is not kept. */
export function loadReflections(
  base: string,
  surah: number,
  ayah: number,
  get: ReflectionsGet = fetch
): Promise<Reflection[]> {
  const url = `${base}/${reflectionsQuery(surah, ayah)}`;
  const known = loaded.get(url);
  if (known) {
    return known;
  }
  const pending = (async () => {
    const res = await get(url);
    if (!res.ok) {
      throw new Error("Reflections request failed");
    }
    return parseReflections(await res.json());
  })();
  loaded.set(url, pending);
  pending.catch(() => loaded.delete(url));
  return pending;
}

/** The section's state, as both apps show it. */
export type ReflectionsView =
  | { status: "closed" | "loading" | "failed" }
  | { status: "ready"; reflections: Reflection[] };
