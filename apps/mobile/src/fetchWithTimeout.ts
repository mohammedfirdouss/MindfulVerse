const REQUEST_TIMEOUT_MS = 30_000;

/** `fetch` that gives up on a stalled connection. Syncing waits for each
 *  request, so one that never ended would stop it until a restart. */
export const fetchWithTimeout = async (
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> => {
  const controller = new AbortController();
  // Not cleared when the headers arrive: the body can stall too.
  setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  init?.signal?.addEventListener("abort", () => controller.abort());
  return await fetch(input, { ...init, signal: controller.signal });
};
