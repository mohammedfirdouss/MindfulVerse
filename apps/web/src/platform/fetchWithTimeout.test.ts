import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchWithTimeout, REQUEST_TIMEOUT_MS } from "./fetchWithTimeout";

const stalled = (_input: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
  });

describe(fetchWithTimeout, () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("gives up on a request that never ends", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", stalled);
    const settled = Promise.allSettled([fetchWithTimeout("https://x.test")]);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    const [outcome] = await settled;
    expect(outcome.status).toBe("rejected");
  });

  it("passes the request on and still lets the caller cancel", async () => {
    const send = vi.fn(stalled);
    vi.stubGlobal("fetch", send);
    const caller = new AbortController();
    const settled = Promise.allSettled([
      fetchWithTimeout("https://x.test", {
        method: "POST",
        signal: caller.signal,
      }),
    ]);
    caller.abort();
    const [outcome] = await settled;
    expect(outcome.status).toBe("rejected");
    expect(send.mock.calls[0]?.[1]?.method).toBe("POST");
  });

  it("also ends a reply that stalls halfway", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", async (_input: unknown, init?: RequestInit) => {
      const body = new ReadableStream({
        start: (stream) => {
          init?.signal?.addEventListener("abort", () =>
            stream.error(new Error("aborted"))
          );
        },
      });
      return new Response(body);
    });
    const reply = await fetchWithTimeout("https://x.test");
    const settled = Promise.allSettled([reply.text()]);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    const [outcome] = await settled;
    expect(outcome.status).toBe("rejected");
  });
});
