import { describe, expect, it } from "vitest";

import { hideAddressDetails } from "./countedAddress";

const counted = (path: string): string =>
  hideAddressDetails({ type: "pageview", url: `https://example.test${path}` })
    .url;

describe(hideAddressDetails, () => {
  it.each([
    ["/circle/abc234", "/circle"],
    ["/Circle/abc234/", "/circle"],
    ["/circle/abc234?v=2#abc234", "/circle"],
    ["/account?next=/circle/abc234", "/account"],
    ["/%63ircle/abc234", "/circle"],
    ["/circle%2Fabc234", "/circle"],
    ["/search?q=patience", "/search"],
    ["/#/circle/abc234", "/"],
  ])("counts %s as %s", (path, expected) => {
    expect(counted(path)).toBe(`https://example.test${expected}`);
  });

  it.each(["/circles", "/read/2", "/", "/%"])("leaves %s alone", (path) => {
    expect(counted(path)).toBe(`https://example.test${path}`);
  });
});
