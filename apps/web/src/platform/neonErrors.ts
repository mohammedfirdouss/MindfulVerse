export const NETWORK_ERROR =
  "Couldn't reach the server. Check your connection and try again.";
const TOO_MANY = "Too many tries. Wait a minute, then try again.";

const HTTP_TOO_MANY = 429;
const HTTP_SERVER_ERROR = 500;

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match.",
  INVALID_OTP: "That code isn't right. Check the email and try again.",
  OTP_EXPIRED: "That code has expired. Ask for a new one.",
  TOO_MANY_ATTEMPTS: "Too many tries with that code. Ask for a new one.",
  USER_ALREADY_EXISTS: "That email already has an account. Sign in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "That email already has an account. Sign in instead.",
};

interface ServerReply {
  code?: string;
  message?: string;
  status?: number;
}

export interface Problem {
  code?: string;
  text: string;
}

/** What to tell someone when signing in fails. Neon's client throws the
 *  server's answer under `error`; anything else never got an answer. */
export function problemFrom(thrown: unknown): Problem {
  const reply = (thrown as { error?: ServerReply } | null)?.error;
  if (!reply?.status || reply.status >= HTTP_SERVER_ERROR) {
    return { text: NETWORK_ERROR };
  }
  const { code, message, status } = reply;
  const known = code ? MESSAGES[code] : undefined;
  return {
    code,
    text:
      known ??
      (status === HTTP_TOO_MANY ? TOO_MANY : (message ?? NETWORK_ERROR)),
  };
}
