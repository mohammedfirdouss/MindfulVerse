import { describe, expect, it } from "vitest";

import {
  checkCircleForm,
  circleShareMessage,
  circleShareUrl,
  circleSummary,
  passagePlace,
  passageStars,
  portionValue,
  whatsappUrl,
} from "./circles-view";

const counts = new Map([
  [18, 110],
  [108, 3],
]);
const verseCount = (s: number) => counts.get(s);

describe("circle share link", () => {
  it("builds the link from the origin", () => {
    expect(circleShareUrl("https://mindfulverse.app", "abc234")).toBe(
      "https://mindfulverse.app/circle/abc234"
    );
    expect(circleShareUrl("http://localhost:5173/", "abc234")).toBe(
      "http://localhost:5173/circle/abc234"
    );
  });

  it("mentions the focus verse only when set", () => {
    const url = "https://x.app/circle/abc234";
    expect(
      circleShareMessage(
        { name: "Friday friends", verse: null },
        "Al-Kahf",
        url
      )
    ).toBe(`Read Al-Kahf with “Friday friends” on MindfulVerse.\n${url}`);
    expect(
      circleShareMessage({ name: "Friday friends", verse: 10 }, "Al-Kahf", url)
    ).toContain("Read Al-Kahf, verse 10, with");
  });

  it("encodes the WhatsApp message", () => {
    expect(whatsappUrl("a b\n&")).toBe("https://wa.me/?text=a%20b%0A%26");
  });

  it("summarises the surah and portion", () => {
    expect(circleSummary({ verse: null }, "Al-Kahf")).toBe("Al-Kahf");
    expect(circleSummary({ verse: 10 }, "Al-Kahf")).toBe("Al-Kahf, verse 10");
    expect(circleSummary({ verse: 7, verseEnd: 12 }, "Al-Kahf")).toBe(
      "Al-Kahf, verses 7 to 12"
    );
  });

  it("names a range in the share message", () => {
    expect(
      circleShareMessage({ name: "F", verse: 7, verseEnd: 12 }, "Al-Kahf", "u")
    ).toContain("Read Al-Kahf, verses 7 to 12, with");
  });
});

describe("circle form check", () => {
  it("accepts a name and surah for the whole surah", () => {
    expect(
      checkCircleForm(
        { name: "  Friday  friends ", portion: "", surah: "18" },
        verseCount
      )
    ).toStrictEqual({
      draft: { name: "Friday friends", surah: 18, verse: null, verseEnd: null },
      ok: true,
    });
  });

  it("needs a name and a surah", () => {
    expect(
      checkCircleForm({ name: "  ", portion: "", surah: "18" }, verseCount).ok
    ).toBeFalsy();
    expect(
      checkCircleForm({ name: "A", portion: "", surah: "" }, verseCount).ok
    ).toBeFalsy();
  });

  it("reads a focus verse or a range, inside the surah", () => {
    expect(
      checkCircleForm({ name: "A", portion: "110", surah: "18" }, verseCount)
    ).toStrictEqual({
      draft: { name: "A", surah: 18, verse: 110, verseEnd: null },
      ok: true,
    });
    expect(
      checkCircleForm({ name: "A", portion: "7-12", surah: "18" }, verseCount)
    ).toStrictEqual({
      draft: { name: "A", surah: 18, verse: 7, verseEnd: 12 },
      ok: true,
    });
    for (const portion of ["4", "1-4", "9-7", "2.5", "x"]) {
      expect(
        checkCircleForm({ name: "A", portion, surah: "108" }, verseCount).ok
      ).toBeFalsy();
    }
  });
});

describe("portion values", () => {
  it("round-trips a circle's portion", () => {
    expect(portionValue({ verse: null, verseEnd: null })).toBe("");
    expect(portionValue({ verse: 7, verseEnd: null })).toBe("7");
    expect(portionValue({ verse: 7, verseEnd: 12 })).toBe("7-12");
  });
});

describe("passage stars", () => {
  const passages = [
    { from: 1, to: 6 },
    { from: 7, to: 12 },
    { from: 13, to: 17 },
  ];

  it("finds the passage the circle has reached", () => {
    expect(passagePlace(passages, { verse: 7, verseEnd: 12 })).toBe(2);
    expect(passagePlace(passages, { verse: 14, verseEnd: null })).toBe(3);
  });

  it("is unknown for a whole surah, a wider portion or no passages", () => {
    expect(passagePlace(passages, { verse: null, verseEnd: null })).toBeNull();
    expect(passagePlace(passages, { verse: 5, verseEnd: 9 })).toBeNull();
    expect(passagePlace([], { verse: 1, verseEnd: 6 })).toBeNull();
  });

  it("shows every passage up to thirty", () => {
    expect(passageStars(18, 9)).toHaveLength(18);
    expect(passageStars(30, 30)).toHaveLength(30);
  });

  it("shows only the row around the current one above thirty", () => {
    expect(passageStars(141, 9)).toStrictEqual([7, 8, 9, 10, 11, 12]);
    expect(passageStars(31, 31)).toStrictEqual([26, 27, 28, 29, 30, 31]);
  });
});
