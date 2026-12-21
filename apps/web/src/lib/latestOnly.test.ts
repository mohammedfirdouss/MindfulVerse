import { describe, expect, it } from "vitest";

import { latestOnly } from "./latestOnly";

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, reject, resolve };
}

describe(latestOnly, () => {
  it("runs the newest term once the slow index arrives", async () => {
    const index = deferred<string[]>();
    const search = latestOnly(async (term: string) =>
      (await index.promise).filter((v) => v.includes(term))
    );
    const first = search("mer");
    const second = search("hope");
    index.resolve(["mercy", "hope", "hopeful"]);
    await expect(first).resolves.toStrictEqual({ stale: true });
    await expect(second).resolves.toStrictEqual({
      stale: false,
      value: ["hope", "hopeful"],
    });
  });

  it("reports a failure only for the newest call", async () => {
    const index = deferred<string[]>();
    const search = latestOnly(async () => await index.promise);
    const first = search("a");
    const second = search("b");
    index.reject(new Error("offline"));
    await expect(first).resolves.toStrictEqual({ stale: true });
    await expect(second).rejects.toThrow("offline");
  });

  it("lets a later call succeed after a failure", async () => {
    let fail = true;
    const search = latestOnly(async (term: string) => {
      if (fail) {
        throw new Error("offline");
      }
      return term;
    });
    await expect(search("a")).rejects.toThrow("offline");
    fail = false;
    await expect(search("b")).resolves.toStrictEqual({
      stale: false,
      value: "b",
    });
  });
});
