import { describe, expect, it } from "vitest";

import {
  deletedCircleCodes,
  feedbackMailto,
  formatTime,
  normalizeOtp,
  notificationsBlocked,
  parseTime,
  shiftTime,
  spokenTime,
  toTime,
  validateEmail,
  validateOtp,
  validatePassword,
} from "./logic";

describe(validateEmail, () => {
  it("requires an email", () => {
    expect(validateEmail("  ")).toBe("Enter your email.");
  });

  it("rejects an obviously malformed email", () => {
    expect(validateEmail("me@home")).toMatch(/doesn't look right/u);
    expect(validateEmail("me home@x.io")).toMatch(/doesn't look right/u);
  });

  it("accepts a plausible one, trimmed", () => {
    expect(validateEmail(" me@example.com ")).toBeNull();
  });
});

describe(validatePassword, () => {
  it("requires one", () => {
    expect(validatePassword("", false)).toBe("Enter your password.");
    expect(validatePassword("", true)).toBe("Choose a password.");
  });

  it("asks for 8 characters only when it is new", () => {
    expect(validatePassword("1234567", true)).toMatch(/at least 8/u);
    expect(validatePassword("12345678", true)).toBeNull();
    expect(validatePassword("123456", false)).toBeNull();
  });
});

describe("OTP", () => {
  it("keeps digits only, up to six", () => {
    expect(normalizeOtp("12 34-56")).toBe("123456");
    expect(normalizeOtp("1234567")).toBe("123456");
    expect(normalizeOtp("abc")).toBe("");
  });

  it("needs exactly six digits", () => {
    expect(validateOtp("123456")).toBeNull();
    expect(validateOtp("12345")).toMatch(/6-digit/u);
    expect(validateOtp("")).toMatch(/6-digit/u);
  });
});

describe("time arithmetic", () => {
  it("parses HH:MM and rejects junk", () => {
    expect(parseTime("07:00")).toBe(420);
    expect(parseTime("7:05")).toBe(425);
    expect(parseTime("23:59")).toBe(1439);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("12:60")).toBeNull();
    expect(parseTime("noon")).toBeNull();
  });

  it("formats minutes, wrapping into one day", () => {
    expect(toTime(420)).toBe("07:00");
    expect(toTime(-15)).toBe("23:45");
    expect(toTime(1440 + 30)).toBe("00:30");
  });

  it("steps by 15 minutes and an hour, wrapping midnight", () => {
    expect(shiftTime("07:00", 15)).toBe("07:15");
    expect(shiftTime("07:00", -15)).toBe("06:45");
    expect(shiftTime("23:45", 15)).toBe("00:00");
    expect(shiftTime("00:00", -15)).toBe("23:45");
    expect(shiftTime("23:30", 60)).toBe("00:30");
    expect(shiftTime("00:30", -60)).toBe("23:30");
  });

  it("snaps an off-grid time to the next slot on a 15-minute step", () => {
    expect(shiftTime("07:10", 15)).toBe("07:15");
    expect(shiftTime("07:10", -15)).toBe("07:00");
    expect(shiftTime("07:10", 60)).toBe("08:10");
  });

  it("falls back to the default for a malformed time", () => {
    expect(shiftTime("bogus", 15)).toBe("07:00");
  });

  it("displays 12-hour time", () => {
    expect(formatTime("07:00")).toBe("7:00 AM");
    expect(formatTime("00:15")).toBe("12:15 AM");
    expect(formatTime("12:00")).toBe("12:00 PM");
    expect(formatTime("21:45")).toBe("9:45 PM");
    expect(formatTime("junk")).toBe("junk");
  });

  it("speaks noon and midnight plainly", () => {
    expect(spokenTime("00:00")).toBe("midnight");
    expect(spokenTime("12:00")).toBe("noon");
    expect(spokenTime("07:30")).toBe("7:30 AM");
  });
});

describe(notificationsBlocked, () => {
  it("is blocked only when denied and the OS won't ask again", () => {
    expect(
      notificationsBlocked({ canAskAgain: false, status: "denied" })
    ).toBeTruthy();
    expect(
      notificationsBlocked({ canAskAgain: true, status: "denied" })
    ).toBeFalsy();
    expect(
      notificationsBlocked({ canAskAgain: true, status: "undetermined" })
    ).toBeFalsy();
    expect(
      notificationsBlocked({ canAskAgain: false, status: "granted" })
    ).toBeFalsy();
    expect(notificationsBlocked(null)).toBeFalsy();
  });
});

describe(feedbackMailto, () => {
  it("matches web's FeedbackLink", () => {
    const href = feedbackMailto("About my MindfulVerse account");
    expect(
      href.startsWith(
        "mailto:mindfulverse.app@gmail.com?subject=About%20my%20MindfulVerse%20account&body="
      )
    ).toBeTruthy();
    expect(decodeURIComponent(href.split("body=")[1])).toBe(
      "Salaam alaykum warahmatullah wabarakatuh!\n\n"
    );
  });
});

describe(deletedCircleCodes, () => {
  it("lists every deleted circle's code", () => {
    expect(
      deletedCircleCodes([{ code: "zzz999" }, { code: "abc234" }])
    ).toStrictEqual(["zzz999", "abc234"]);
  });

  it("skips rows without a code and anything that isn't a list", () => {
    expect(deletedCircleCodes([null, { code: 4 }, {}])).toStrictEqual([]);
    expect(deletedCircleCodes(null)).toStrictEqual([]);
  });
});
