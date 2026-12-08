export const REQUEST_TIMEOUT_MS = 30_000;

/** Cancels a stalled request. Syncing waits for each request, so one that never
 *  ended would stop it until a reload. */
export function timeoutSignal(caller?: AbortSignal | null): AbortSignal {
  const controller = new AbortController();
  // Not cleared when the headers arrive: the body can stall too.
  setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  caller?.addEventListener("abort", () => controller.abort());
  return controller.signal;
}

export const fetchWithTimeout: typeof fetch = async (input, init) =>
  await fetch(input, { ...init, signal: timeoutSignal(init?.signal) });
