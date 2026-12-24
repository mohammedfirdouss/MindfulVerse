import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DOWNLOAD_TIMEOUT_MS,
  downloadText,
  fetchWithTimeout,
} from "./fetchWithTimeout";

const SECOND = 1000;

/** A fake link: the reply starts after `startMs`, and its body takes
 *  `bodyMs` more. Both stop when the request's signal aborts. */
function slowLink(startMs: number, bodyMs: number, status = 200) {
  return vi.fn(
    (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        const aborted = () => reject(new Error("aborted"));
        signal?.addEventListener("abort", aborted);
        setTimeout(() => {
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: () =>
              new Promise<string>((done, fail) => {
                signal?.addEventListener("abort", () =>
                  fail(new Error("aborted"))
                );
                setTimeout(() => done("{}"), bodyMs);
              }),
          } as Response);
        }, startMs);
      })
  );
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe(downloadText, () => {
  it("finishes a body that takes minutes, once the reply has started", async () => {
    vi.stubGlobal("fetch", slowLink(2 * SECOND, 120 * SECOND));
    const result = downloadText("https://example.test/2.json");
    await vi.advanceTimersByTimeAsync(125 * SECOND);
    await expect(result).resolves.toStrictEqual({
      ok: true,
      status: 200,
      text: "{}",
    });
    // Both timers were cleared when it settled.
    expect(vi.getTimerCount()).toBe(0);
  });

  it("gives up when the reply hasn't started after 30 seconds", async () => {
    vi.stubGlobal("fetch", slowLink(60 * SECOND, 0));
    const result = downloadText("https://example.test/2.json");
    const caught = result.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(31 * SECOND);
    await expect(caught).resolves.toStrictEqual(new Error("aborted"));
  });

  it("gives up when the whole body takes longer than its limit", async () => {
    vi.stubGlobal("fetch", slowLink(SECOND, DOWNLOAD_TIMEOUT_MS));
    const result = downloadText("https://example.test/2.json");
    const caught = result.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(DOWNLOAD_TIMEOUT_MS + SECOND);
    await expect(caught).resolves.toStrictEqual(new Error("aborted"));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reports a failed reply without reading its body", async () => {
    vi.stubGlobal("fetch", slowLink(SECOND, 0, 404));
    const result = downloadText("https://example.test/2.json");
    await vi.advanceTimersByTimeAsync(2 * SECOND);
    await expect(result).resolves.toStrictEqual({
      ok: false,
      status: 404,
      text: "",
    });
  });
});

describe(fetchWithTimeout, () => {
  it("still gives up after 30 seconds", async () => {
    vi.stubGlobal("fetch", slowLink(60 * SECOND, 0));
    const result = fetchWithTimeout("https://example.test/a");
    const caught = result.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(31 * SECOND);
    await expect(caught).resolves.toStrictEqual(new Error("aborted"));
  });

  it("clears its timer when the request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("offline")))
    );
    await expect(fetchWithTimeout("https://example.test/a")).rejects.toThrow(
      "offline"
    );
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops when the caller aborts", async () => {
    vi.stubGlobal("fetch", slowLink(10 * SECOND, 0));
    const caller = new AbortController();
    const result = fetchWithTimeout("https://example.test/a", {
      signal: caller.signal,
    });
    const caught = result.catch((error: unknown) => error);
    caller.abort();
    await expect(caught).resolves.toStrictEqual(new Error("aborted"));
  });
});
