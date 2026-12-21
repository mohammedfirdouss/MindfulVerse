// Recognising a database insert that hit a unique key, whichever way the
// backend reports it: the Postgres code, an HTTP 409, or the message text.

const DUPLICATE_MESSAGE =
  /duplicate key|already exists|unique constraint|conflict/iu;

/** True when an insert failed because the row (or its key) already exists. */
export function isDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const e = error as {
    code?: unknown;
    statusCode?: unknown;
    status?: unknown;
    message?: unknown;
  };
  const code = String(e.code ?? "");
  if (code === "23505" || code === "409") {
    return true;
  }
  // Another specific code (a foreign key, a check, a retry) is never a duplicate.
  if (code !== "") {
    return false;
  }
  if (e.statusCode === 409 || e.status === 409) {
    return true;
  }
  return typeof e.message === "string" && DUPLICATE_MESSAGE.test(e.message);
}
