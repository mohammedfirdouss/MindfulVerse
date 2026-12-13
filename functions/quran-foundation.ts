// What the functions that call Quran Foundation share: their hosts, a
// client credentials token kept until shortly before it runs out, and the
// public, anonymous replies they give.

const HTTP_NO_CONTENT = 204;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_METHOD_NOT_ALLOWED = 405;
const MS_PER_SECOND = 1000;
// Ask for a new token this long before the old one runs out.
const TOKEN_MARGIN_S = 60;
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

export const qfEnv = (value: string | undefined): QfConfig["env"] =>
  value === "production" ? "production" : "prelive";

/** The config from QF_CLIENT_ID, QF_CLIENT_SECRET and QF_ENV. */
export function qfConfigFromEnv(): QfConfig {
  const { QF_CLIENT_ID, QF_CLIENT_SECRET, QF_ENV } = process.env;
  if (!(QF_CLIENT_ID && QF_CLIENT_SECRET)) {
    throw new Error("QF_CLIENT_ID and QF_CLIENT_SECRET must be set");
  }
  return {
    clientId: QF_CLIENT_ID,
    clientSecret: QF_CLIENT_SECRET,
    env: qfEnv(QF_ENV),
  };
}

interface Token {
  value: string;
  until: number;
}

/** GETs a path on Quran Foundation's API with a client credentials token.
 *  `scopes` are tried in order until one is granted. A refused token is
 *  replaced once. The secret never leaves here. */
export function createQfGet(
  config: QfConfig,
  scopes: readonly string[],
  get: typeof fetch = fetch,
  now: () => number = Date.now
): (path: string) => Promise<Response> {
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
    let res: Response | null = null;
    for (const scope of scopes) {
      res = await askToken(scope);
      if (res.status !== HTTP_BAD_REQUEST) {
        break;
      }
    }
    if (!res?.ok) {
      throw new Error(
        `Quran Foundation token request failed: ${res?.status ?? "no scope"}`
      );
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

  return async (path: string): Promise<Response> => {
    const call = async () =>
      get(`${hosts.api}${path}`, {
        headers: {
          "User-Agent": USER_AGENT,
          "x-auth-token": await currentToken(),
          "x-client-id": config.clientId,
        },
        signal: AbortSignal.timeout(QF_TIMEOUT_MS),
      });
    const res = await call();
    if (res.status !== HTTP_UNAUTHORIZED) {
      return res;
    }
    token = null;
    return await call();
  };
}

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Origin": "*",
};

/** JSON any site may read, kept by callers for `maxAge` seconds. */
export const reply = (
  status: number,
  body: unknown,
  maxAge: number
): Response =>
  Response.json(body, {
    headers: {
      ...corsHeaders,
      "Cache-Control": maxAge > 0 ? `public, max-age=${maxAge}` : "no-store",
    },
    status,
  });

export const fail = (
  status: number,
  error: string,
  message: string
): Response => reply(status, { error, message }, 0);

/** The reply to anything but a GET, or null for a GET. */
export function notGet(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: corsHeaders,
      status: HTTP_NO_CONTENT,
    });
  }
  return req.method === "GET"
    ? null
    : fail(HTTP_METHOD_NOT_ALLOWED, "method_not_allowed", "Use GET.");
}
