import { describe, expect, it } from "vitest";

import { NETWORK_ERROR, problemFrom } from "./neonErrors";

const reply = (status: number, code?: string, message?: string) =>
  Object.assign(new Error("thrown"), { error: { code, message, status } });

describe(problemFrom, () => {
  it("explains a wrong password and a wrong code", () => {
    expect(problemFrom(reply(401, "INVALID_EMAIL_OR_PASSWORD"))).toStrictEqual({
      code: "INVALID_EMAIL_OR_PASSWORD",
      text: "That email and password don't match.",
    });
    expect(problemFrom(reply(400, "INVALID_OTP")).text).toContain("code");
  });

  it("keeps the server's own words for anything else it refuses", () => {
    expect(
      problemFrom(reply(400, "PASSWORD_TOO_SHORT", "Too short")).text
    ).toBe("Too short");
  });

  it("says to wait after too many tries", () => {
    expect(problemFrom(reply(429)).text).toContain("Wait a minute");
  });

  it("blames the connection only when there was no useful answer", () => {
    for (const thrown of [new TypeError("Failed to fetch"), reply(503), null]) {
      expect(problemFrom(thrown).text).toBe(NETWORK_ERROR);
    }
  });
});
