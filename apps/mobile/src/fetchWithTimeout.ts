const REQUEST_TIMEOUT_MS = 30_000;

/** A whole data file, like one surah of as-Sa'di (up to ~490 KB): 5 minutes
 *  covers it at about 13 kbit/s. The reply must still start within
 *  REQUEST_TIMEOUT_MS, so a dead link fails as fast as before. */
export const DOWNLOAD_TIMEOUT_MS = 300_000;

/** An AbortController that gives up after `ms`, and also when `caller`
 *  aborts. `done` clears the timer and lets go of `caller`. */
function limited(ms: number, caller?: AbortSignal | null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const onAbort = () => controller.abort();
  caller?.addEventListener("abort", onAbort, { once: true });
  return {
    done: () => {
      clearTimeout(timer);
      caller?.removeEventListener("abort", onAbort);
    },
    signal: controller.signal,
  };
}

/** `fetch` that gives up on a stalled connection. Syncing waits for each
 *  request, so one that never ended would stop it until a restart. */
export const fetchWithTimeout = async (
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> => {
  const limit = limited(REQUEST_TIMEOUT_MS, init?.signal);
  try {
    // Kept once the headers arrive: the caller still reads the body, which
    // can stall too. Aborting after it is read does nothing.
    return await fetch(input, { ...init, signal: limit.signal });
  } catch (error) {
    limit.done();
    throw error;
  }
};

/** Fetches a file and reads it whole. The reply must start within 30 s and
 *  the whole body arrive within `timeoutMs`; both timers are cleared when it
 *  settles. The body is read only for a 2xx reply. */
export async function downloadText(
  url: string,
  timeoutMs: number = DOWNLOAD_TIMEOUT_MS
): Promise<{ ok: boolean; status: number; text: string }> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const start = setTimeout(abort, REQUEST_TIMEOUT_MS);
  const whole = setTimeout(abort, timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    // The reply has started: from here only the longer limit applies.
    clearTimeout(start);
    if (!res.ok) {
      return { ok: false, status: res.status, text: "" };
    }
    return { ok: true, status: res.status, text: await res.text() };
  } finally {
    clearTimeout(start);
    clearTimeout(whole);
  }
}
