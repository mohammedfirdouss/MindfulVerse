import { resolve4, resolve6 } from "node:dns/promises";

import { countHit, jsonError, sha256Hex } from "./daily-verse";
import { query } from "./host";
import {
  checkDomain,
  newApiKey,
  newToken,
  normalizeDomain,
} from "./verify-domain";

export const TERMS_VERSION = "2026-10-28";

export interface KeyDeps {
  now: () => number;
  ip: (req: Request) => string;
  attempt: (bucket: string, day: string, limit: number) => Promise<boolean>;
  savePending: (p: {
    domain: string;
    token: string;
    siteName: string;
    contactEmail: string | null;
    termsVersion: string;
    expiresAt: string;
  }) => Promise<void>;
  loadPending: (
    domain: string,
    token: string
  ) => Promise<{
    siteName: string;
    contactEmail: string | null;
    termsVersion: string;
    expiresAt: string;
  } | null>;
  issueKey: (p: {
    domain: string;
    keyHash: string;
    siteName: string;
    contactEmail: string | null;
    termsVersion: string;
  }) => Promise<void>;
  check: (domain: string, token: string) => Promise<boolean>;
}

const HTTP_OK = 200;
const HTTP_NO_CONTENT = 204;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_SERVER_ERROR = 500;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_UNPROCESSABLE = 422;
const HTTP_TOO_MANY_REQUESTS = 429;

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const SITE_NAME_MAX = 80;
const IP_ATTEMPT_LIMIT = 20;
const DOMAIN_ATTEMPT_LIMIT = 10;
const DAY_LENGTH = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

const corsHeaders = (): Record<string, string> => ({
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
});

const withCors = (res: Response): Response => {
  for (const [name, value] of Object.entries(corsHeaders())) {
    res.headers.set(name, value);
  }
  return res;
};

const fail = (status: number, error: string, message: string): Response =>
  withCors(jsonError(status, error, message));

const ok = (body: unknown): Response =>
  Response.json(body, { headers: corsHeaders(), status: HTTP_OK });

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const handleStart = async (
  req: Request,
  body: Record<string, unknown>,
  deps: KeyDeps
): Promise<Response> => {
  if (body.acceptTerms !== true) {
    return fail(
      HTTP_BAD_REQUEST,
      "terms_required",
      "You must accept the terms to get a key."
    );
  }
  const siteName = text(body.siteName);
  if (siteName.length < 1 || siteName.length > SITE_NAME_MAX) {
    return fail(
      HTTP_BAD_REQUEST,
      "invalid_site_name",
      `siteName must be 1-${SITE_NAME_MAX} characters.`
    );
  }
  const domain = normalizeDomain(text(body.siteUrl));
  if (!domain) {
    return fail(
      HTTP_BAD_REQUEST,
      "invalid_domain",
      "siteUrl must be a public https site."
    );
  }
  const email = text(body.contactEmail);
  if (email && !EMAIL_PATTERN.test(email)) {
    return fail(HTTP_BAD_REQUEST, "invalid_email", "contactEmail is invalid.");
  }

  const day = new Date(deps.now()).toISOString().slice(0, DAY_LENGTH);
  const allowed = await deps.attempt(
    `start-ip:${deps.ip(req)}`,
    day,
    IP_ATTEMPT_LIMIT
  );
  if (!allowed) {
    return fail(
      HTTP_TOO_MANY_REQUESTS,
      "too_many_attempts",
      "Too many attempts today. Try again tomorrow."
    );
  }

  const token = newToken();
  const expiresAt = new Date(deps.now() + TOKEN_TTL_MS).toISOString();
  await deps.savePending({
    contactEmail: email || null,
    domain,
    expiresAt,
    siteName,
    termsVersion: TERMS_VERSION,
    token,
  });
  return ok({
    domain,
    expiresAt,
    fileUrl: `https://${domain}/.well-known/mindfulverse-verify.txt`,
    metaTag: `<meta name="mindfulverse-verification" content="${token}">`,
    token,
  });
};

const handleVerify = async (
  req: Request,
  body: Record<string, unknown>,
  deps: KeyDeps
): Promise<Response> => {
  const domain = normalizeDomain(text(body.domain));
  if (!domain) {
    return fail(HTTP_BAD_REQUEST, "invalid_domain", "domain is invalid.");
  }
  const token = text(body.token);
  const pending = token ? await deps.loadPending(domain, token) : null;
  if (!pending || !(Date.parse(pending.expiresAt) > deps.now())) {
    return fail(
      HTTP_NOT_FOUND,
      "no_pending",
      "No pending verification. Start again."
    );
  }

  const day = new Date(deps.now()).toISOString().slice(0, DAY_LENGTH);
  const ipAllowed = await deps.attempt(
    `ip:${deps.ip(req)}`,
    day,
    IP_ATTEMPT_LIMIT
  );
  const domainAllowed = await deps.attempt(
    `domain:${domain}`,
    day,
    DOMAIN_ATTEMPT_LIMIT
  );
  if (!(ipAllowed && domainAllowed)) {
    return fail(
      HTTP_TOO_MANY_REQUESTS,
      "too_many_attempts",
      "Too many attempts today. Try again tomorrow."
    );
  }

  if (!(await deps.check(domain, token))) {
    return fail(
      HTTP_UNPROCESSABLE,
      "not_found_on_site",
      "Verification token not found on your site."
    );
  }

  const apiKey = newApiKey();
  try {
    await deps.issueKey({
      contactEmail: pending.contactEmail,
      domain,
      keyHash: await sha256Hex(apiKey),
      siteName: pending.siteName,
      termsVersion: pending.termsVersion,
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) {
      return fail(HTTP_CONFLICT, "conflict", "Try again.");
    }
    throw error;
  }
  const res = ok({ apiKey, domain });
  res.headers.set("Cache-Control", "no-store");
  return res;
};

export const handleApiKeys = async (
  req: Request,
  deps: KeyDeps
): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: corsHeaders(),
      status: HTTP_NO_CONTENT,
    });
  }
  if (req.method !== "POST") {
    return fail(HTTP_METHOD_NOT_ALLOWED, "method_not_allowed", "Use POST.");
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error("not an object");
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return fail(HTTP_BAD_REQUEST, "bad_request", "Body must be a JSON object.");
  }

  if (body.action === "start") {
    return handleStart(req, body, deps);
  }
  if (body.action === "verify") {
    return handleVerify(req, body, deps);
  }
  return fail(HTTP_BAD_REQUEST, "bad_request", "Unknown action.");
};

/** The proxy appends the real client address last; earlier entries are client-supplied. */
export const clientIp = (req: Request): string => {
  const parts = (req.headers.get("x-forwarded-for") ?? "").split(",");
  return parts.at(-1)?.trim() || "unknown";
};

type DnsLookup = (host: string, type: "A" | "AAAA") => Promise<string[]>;

/** A and AAAA records together; one failing type is "none", both failing throws. */
export const resolveHost = async (
  host: string,
  lookup: DnsLookup
): Promise<string[]> => {
  const [a, aaaa] = await Promise.allSettled([
    lookup(host, "A"),
    lookup(host, "AAAA"),
  ]);
  if (a.status === "rejected" && aaaa.status === "rejected") {
    throw new Error("dns lookup failed");
  }
  return [
    ...(a.status === "fulfilled" ? a.value : []),
    ...(aaaa.status === "fulfilled" ? aaaa.value : []),
  ];
};

interface PendingRow {
  contactEmail: string | null;
  expiresAt: Date;
  siteName: string;
  termsVersion: string;
}

const deps: KeyDeps = {
  attempt: async (bucket, day, limit) => (await countHit(bucket, day)) <= limit,
  check: (domain, token) =>
    checkDomain(domain, token, fetch, (host) =>
      resolveHost(host, (h, type) => (type === "A" ? resolve4(h) : resolve6(h)))
    ),
  ip: clientIp,
  issueKey: async (p) => {
    await query("SELECT public.issue_api_key($1, $2, $3, $4, $5)", [
      p.domain,
      p.keyHash,
      p.siteName,
      p.contactEmail,
      p.termsVersion,
    ]);
  },
  loadPending: async (domain, token) => {
    const [row] = await query<PendingRow>(
      `SELECT site_name AS "siteName", contact_email AS "contactEmail",
              terms_version AS "termsVersion", expires_at AS "expiresAt"
       FROM public.api_key_verifications WHERE domain = $1 AND token = $2`,
      [domain, token]
    );
    return row ? { ...row, expiresAt: row.expiresAt.toISOString() } : null;
  },
  now: () => Date.now(),
  savePending: async (p) => {
    await query(
      "SELECT public.save_api_key_verification($1, $2, $3, $4, $5, $6)",
      [
        p.domain,
        p.token,
        p.siteName,
        p.contactEmail,
        p.termsVersion,
        p.expiresAt,
      ]
    );
  },
};

export default {
  fetch: async (req: Request): Promise<Response> => {
    try {
      return await handleApiKeys(req, deps);
    } catch (error) {
      console.error("api-keys: failed", error);
      return fail(
        HTTP_SERVER_ERROR,
        "server_error",
        "Something went wrong. Try again shortly."
      );
    }
  },
};
