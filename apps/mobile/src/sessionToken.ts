import type { AccountUser } from "@mindfulverse/core/sync/backend";

const REFRESH_EARLY_MS = 120_000;

export interface SessionToken {
  token: string;
  user: AccountUser;
  receivedAt: number;
  refreshAt: number;
}

interface Claims {
  email: string;
  exp: number;
  iat: number;
  name?: string;
  sub: string;
}

/** Reads who a token is for and when to replace it. The server's times are
 *  used only for how long it lasts, so a phone with a wrong clock still works. */
export function readToken(token: string, now: number): SessionToken {
  const payload = (token.split(".")[1] ?? "")
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  const bytes = Uint8Array.from(atob(payload), (c) => c.codePointAt(0) ?? 0);
  const claims = JSON.parse(new TextDecoder().decode(bytes)) as Claims;
  const lifetime = (claims.exp - claims.iat) * 1000;
  if (!(claims.sub && lifetime > 0)) {
    throw new Error("The sign-in token is missing its user or its times");
  }
  return {
    receivedAt: now,
    refreshAt: now + lifetime - Math.min(REFRESH_EARLY_MS, lifetime / 2),
    token,
    user: {
      email: claims.email,
      id: claims.sub,
      name: claims.name || undefined,
    },
  };
}

/** False too when the phone's clock was set back since the token came. */
export function isFresh(held: SessionToken, now: number): boolean {
  return now >= held.receivedAt && now < held.refreshAt;
}
