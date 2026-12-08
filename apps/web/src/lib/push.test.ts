import { describe, expect, it } from "vitest";

import { madeWithKey } from "./push";

const KEY = Uint8Array.from([4, 1, 2, 3]);
const subscription = (key: Uint8Array | null) =>
  ({
    options: { applicationServerKey: key?.buffer ?? null },
  }) as unknown as PushSubscription;

describe(madeWithKey, () => {
  it("accepts a subscription made with the current key", () => {
    expect(madeWithKey(subscription(Uint8Array.from(KEY)), KEY)).toBeTruthy();
  });

  it("refuses one made with another key", () => {
    expect(
      madeWithKey(subscription(Uint8Array.from([4, 1, 2, 9])), KEY)
    ).toBeFalsy();
  });

  it("keeps one whose browser doesn't report the key", () => {
    expect(madeWithKey(subscription(null), KEY)).toBeTruthy();
  });
});
