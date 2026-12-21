import { describe, expect, it } from "vitest";

import { retryWhenBack } from "./retryWhenBack";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A stand-in for the online and visibility events. */
const fakeBack = () => {
  let listeners: (() => void)[] = [];
  return {
    fire: () => {
      // A snapshot: a retry unsubscribes and may subscribe again mid-loop.
      const now = listeners;
      for (const l of now) {
        l();
      }
    },
    listening: () => listeners.length,
    onBack: (retry: () => void) => {
      listeners = [...listeners, retry];
      return () => {
        listeners = listeners.filter((l) => l !== retry);
      };
    },
  };
};

describe(retryWhenBack, () => {
  it("delivers the first result and does not wait when load succeeds", async () => {
    const back = fakeBack();
    const got: string[] = [];
    retryWhenBack(
      async () => "112:4",
      (v) => got.push(v),
      back.onBack
    );
    await flush();
    expect(got).toStrictEqual(["112:4"]);
    expect(back.listening()).toBe(0);
  });

  it("retries when the connection comes back after a failure", async () => {
    const back = fakeBack();
    const got: string[] = [];
    let online = false;
    let calls = 0;
    const load = async () => {
      calls += 1;
      if (!online) {
        throw new Error("offline");
      }
      return "112:4";
    };
    retryWhenBack(load, (v) => got.push(v), back.onBack);
    await flush();
    expect(got).toStrictEqual([]);
    expect(back.listening()).toBe(1);

    // Still offline: tries again, keeps waiting.
    back.fire();
    await flush();
    expect(calls).toBe(2);
    expect(back.listening()).toBe(1);

    online = true;
    back.fire();
    await flush();
    expect(got).toStrictEqual(["112:4"]);
    expect(calls).toBe(3);
    expect(back.listening()).toBe(0);
  });

  it("stops retrying and delivers nothing once cancelled", async () => {
    const back = fakeBack();
    const got: string[] = [];
    let fail = true;
    const cancel = retryWhenBack(
      async () => {
        if (fail) {
          throw new Error("offline");
        }
        return "112:4";
      },
      (v) => got.push(v),
      back.onBack
    );
    await flush();
    cancel();
    expect(back.listening()).toBe(0);
    fail = false;
    back.fire();
    await flush();
    expect(got).toStrictEqual([]);
  });

  it("drops a result that lands after cancelling", async () => {
    const back = fakeBack();
    const got: string[] = [];
    let resolve: (v: string) => void = () => {};
    const cancel = retryWhenBack(
      () =>
        new Promise<string>((r) => {
          resolve = r;
        }),
      (v) => got.push(v),
      back.onBack
    );
    cancel();
    resolve("76:12");
    await flush();
    expect(got).toStrictEqual([]);
  });
});
