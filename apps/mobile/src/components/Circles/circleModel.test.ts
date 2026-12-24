import { circleError } from "@mindfulverse/core/circles";
import type { KhatmCircle, SurahCircle } from "@mindfulverse/core/circles";
import type { SurahMeta } from "@mindfulverse/core/types";
import { describe, expect, it, vi } from "vitest";

import {
  checkPortion,
  circleEntries,
  circleSummary,
  CREATED_LINE,
  deleteLine,
  fittingVerse,
  INVITE_FULL_NOTE,
  inviteMessage,
  inviteUrl,
  leadCircle,
  passagePlace,
  passageRows,
  portionChoiceLabel,
  portionChoices,
  portionValue,
  PRIVACY_LINE,
  readTogetherLine,
  resolveCircleLink,
  startView,
} from "./circleModel";
import type { LinkDeps } from "./circleModel";

const surahs = new Map<number, SurahMeta>([
  [1, { ayahCount: 7, name: "Al-Fatihah", number: 1 }],
  [18, { ayahCount: 110, name: "Al-Kahf", number: 18 }],
  [103, { ayahCount: 3, name: "Al-'Asr", number: 103 }],
]);

const circle: SurahCircle = {
  code: "abc234",
  name: "Friday friends",
  plan: null,
  startDay: null,
  surah: 18,
  updatedAt: 1,
  verse: 10,
  verseEnd: null,
};

const passages = [
  { from: 1, theme: "Praise", to: 8 },
  { from: 9, theme: "The cave", to: 26 },
  { from: 27, theme: "Two gardens", to: 27 },
];

function deps(over: Partial<LinkDeps> = {}): LinkDeps {
  return {
    fetch: vi.fn(async () => ({ ok: true as const, value: circle })),
    full: vi.fn(() => false),
    join: vi.fn(() => true),
    setSurah: vi.fn(),
    ...over,
  };
}

describe(inviteUrl, () => {
  it("points at the web circle path", () => {
    expect(inviteUrl("abc234")).toBe("https://mindfulverse.app/circle/abc234");
  });
});

describe(inviteMessage, () => {
  it("names the circle, surah and focus verse, link last", () => {
    expect(inviteMessage(circle, surahs)).toBe(
      "Read Al-Kahf, verse 10, with “Friday friends” on MindfulVerse.\nhttps://mindfulverse.app/circle/abc234"
    );
  });

  it("leaves out the verse when there is none", () => {
    expect(inviteMessage({ ...circle, verse: null }, surahs)).toBe(
      "Read Al-Kahf with “Friday friends” on MindfulVerse.\nhttps://mindfulverse.app/circle/abc234"
    );
  });
});

describe(circleSummary, () => {
  it("shows the surah and portion", () => {
    expect(circleSummary(circle, surahs)).toBe("Al-Kahf, verse 10");
    expect(circleSummary({ ...circle, verse: 7, verseEnd: 12 }, surahs)).toBe(
      "Al-Kahf, verses 7 to 12"
    );
    expect(circleSummary({ surah: 94, verse: null }, surahs)).toBe("Surah 94");
  });
});

describe("range in the invite", () => {
  it("names the range", () => {
    expect(inviteMessage({ ...circle, verse: 7, verseEnd: 12 }, surahs)).toBe(
      "Read Al-Kahf, verses 7 to 12, with “Friday friends” on MindfulVerse.\nhttps://mindfulverse.app/circle/abc234"
    );
  });
});

describe("circle copy", () => {
  it("matches the web wording", () => {
    expect(CREATED_LINE).toBe(
      "Your circle is ready. Share the link or the QR code below."
    );
    expect(deleteLine("F")).toBe("Delete F? Members keep their reflections.");
    expect(INVITE_FULL_NOTE).toBe(
      "You’re already in 3 circles. Leave one on the Circles page, then open this link again."
    );
  });
});

describe(portionValue, () => {
  it("round-trips a circle's portion", () => {
    expect(portionValue({ verse: null, verseEnd: null })).toBe("");
    expect(portionValue({ verse: 7, verseEnd: null })).toBe("7");
    expect(portionValue({ verse: 7, verseEnd: 7 })).toBe("7");
    expect(portionValue({ verse: 7, verseEnd: 12 })).toBe("7-12");
  });
});

describe(portionChoices, () => {
  it("offers the whole surah, then each passage", () => {
    expect(portionChoices(passages, "9-26")).toStrictEqual([
      { label: "The whole surah", value: "" },
      { label: "Verses 1 to 8: Praise", value: "1-8" },
      { label: "Verses 9 to 26: The cave", value: "9-26" },
      { label: "Verse 27: Two gardens", value: "27" },
    ]);
  });

  it("keeps a portion that isn't a passage as its own choice", () => {
    expect(portionChoices(passages, "10")[1]).toStrictEqual({
      label: "Verse 10",
      value: "10",
    });
    expect(portionChoices(passages, "3-5")[1]).toStrictEqual({
      label: "Verses 3 to 5",
      value: "3-5",
    });
    expect(portionChoiceLabel(passages, "")).toBe("The whole surah");
    expect(portionChoiceLabel(passages, "27")).toBe("Verse 27: Two gardens");
  });
});

describe(checkPortion, () => {
  it("reads the whole surah, a focus verse or a range", () => {
    expect(checkPortion(" ", 7)).toStrictEqual({
      ok: true,
      verse: null,
      verseEnd: null,
    });
    expect(checkPortion("7", 7)).toStrictEqual({
      ok: true,
      verse: 7,
      verseEnd: null,
    });
    expect(checkPortion("2-5", 7)).toStrictEqual({
      ok: true,
      verse: 2,
      verseEnd: 5,
    });
  });

  it("rejects a portion outside the surah", () => {
    for (const bad of ["0", "8", "1-8", "5-2", "2.5", "x"]) {
      expect(checkPortion(bad, 7)).toStrictEqual({
        message: "Choose this week’s verses again for this surah.",
        ok: false,
      });
    }
    expect(checkPortion("286", undefined).ok).toBeTruthy();
  });
});

describe(circleEntries, () => {
  const other: SurahCircle = { ...circle, code: "xyz789", name: "Sisters" };
  const third: SurahCircle = { ...circle, code: "def456", name: "Neighbours" };

  it("lists joined circles first, then the ones you started, each once", () => {
    const fresh = { ...circle, name: "Friday friends (renamed)" };
    const entries = circleEntries([other, circle], [third, fresh]);
    expect(entries.map((e) => e.circle.code)).toStrictEqual([
      "xyz789",
      "abc234",
      "def456",
    ]);
    expect(entries[1]?.circle.name).toBe("Friday friends (renamed)");
    expect(entries.map((e) => [e.owned, e.joined, e.onHome])).toStrictEqual([
      [false, true, true],
      [true, true, false],
      [true, false, false],
    ]);
  });

  it("puts nothing on Home when nothing is joined", () => {
    expect(circleEntries([], [circle])).toStrictEqual([
      { circle, joined: false, onHome: false, owned: true },
    ]);
    expect(circleEntries([], [])).toStrictEqual([]);
  });
});

describe(startView, () => {
  const base = {
    accountLoading: false,
    count: 1,
    formOpen: false,
    ownedLoaded: true,
    signedIn: true,
  };

  it("waits for the account, and asks to sign in when signed out", () => {
    expect(startView({ ...base, accountLoading: true })).toBe("none");
    expect(startView({ ...base, signedIn: false })).toBe("signed-out");
  });

  it("shows the form straight away only when there are no circles", () => {
    expect(startView(base)).toBe("button");
    expect(startView({ ...base, count: 0 })).toBe("form");
    expect(startView({ ...base, formOpen: true })).toBe("form");
  });

  it("doesn't flash the form while your circles load", () => {
    expect(startView({ ...base, count: 0, ownedLoaded: false })).toBe("none");
  });
});

describe(readTogetherLine, () => {
  it("lists finished surahs, not the current one", () => {
    const week = 7 * 24 * 60 * 60 * 1000;
    const history = [
      { endedAt: week, startedAt: 0, surah: 1 },
      { endedAt: 2 * week, startedAt: week, surah: 18 },
      { endedAt: 3 * week, startedAt: 2 * week, surah: 103 },
      { endedAt: null, startedAt: 3 * week, surah: 18 },
    ];
    expect(readTogetherLine(history, 18, surahs)).toBe(
      "Read together: Al-Fatihah, Al-'Asr"
    );
    expect(readTogetherLine(history.slice(1, 2), 18, surahs)).toBeNull();
    expect(readTogetherLine([], 18, surahs)).toBeNull();
  });
});

describe(fittingVerse, () => {
  it("drops a verse the surah doesn't have", () => {
    expect(fittingVerse(10, 3)).toBeNull();
    expect(fittingVerse(3, 3)).toBe(3);
    expect(fittingVerse(10, undefined)).toBe(10);
    expect(fittingVerse(null, 3)).toBeNull();
  });
});

const khatm: KhatmCircle = {
  code: "kkk234",
  name: "Ramadan friends",
  plan: "khatm30",
  startDay: "2027-02-08",
  surah: null,
  updatedAt: 1,
  verse: null,
  verseEnd: null,
};

describe("a khatm circle", () => {
  it("joins from its link and opens the circle, not a surah", async () => {
    const d = deps({
      fetch: vi.fn(async () => ({ ok: true as const, value: khatm })),
    });
    await expect(resolveCircleLink("kkk234", d)).resolves.toStrictEqual({
      code: "kkk234",
      kind: "khatm",
    });
    expect(d.join).toHaveBeenCalledWith(khatm);
  });

  it("shares a link that says it is the whole Qur'an", () => {
    expect(inviteMessage(khatm, surahs)).toBe(
      "Read the whole Qur’an together this Ramadan with “Ramadan friends” on MindfulVerse.\nhttps://mindfulverse.app/circle/kkk234"
    );
  });

  it("is never the circle with next week's verses", () => {
    expect(
      leadCircle(
        [{ circle: khatm, joined: true, onHome: true, owned: true }],
        new Map(),
        surahs
      )
    ).toBeNull();
  });
});

describe(resolveCircleLink, () => {
  it("joins a named circle and opens its focus verse", async () => {
    const d = deps();
    await expect(resolveCircleLink("abc234", d)).resolves.toStrictEqual({
      kind: "tadabbur",
      surah: 18,
      verse: 10,
    });
    expect(d.join).toHaveBeenCalledWith(circle);
  });

  it.each([
    "https://mindfulverse.app/circle/abc234",
    "https://mindfulverse.vercel.app/circle/abc234",
  ])("opens an invite shared as %s", async (link) => {
    const d = deps();
    await expect(resolveCircleLink(link, d)).resolves.toStrictEqual({
      kind: "tadabbur",
      surah: 18,
      verse: 10,
    });
    expect(d.fetch).toHaveBeenCalledWith("abc234");
  });

  it("keeps old numeric links as surah links and stays in your circles", async () => {
    const d = deps();
    await expect(resolveCircleLink("94", d)).resolves.toStrictEqual({
      kind: "tadabbur",
      surah: 94,
      verse: null,
    });
    expect(d.setSurah).toHaveBeenCalledWith(94);
    expect(d.fetch).not.toHaveBeenCalled();
  });

  it("says a link that is neither isn't a circle link", async () => {
    const d = deps();
    const bad = {
      kind: "failed",
      message: "This isn’t a circle link.",
      retry: false,
    };
    await expect(resolveCircleLink("nope!", d)).resolves.toStrictEqual(bad);
    await expect(resolveCircleLink("115", d)).resolves.toStrictEqual(bad);
  });

  it("doesn't join a fourth circle", async () => {
    const d = deps({ full: vi.fn(() => true) });
    await expect(resolveCircleLink("abc234", d)).resolves.toStrictEqual({
      kind: "full",
      message: INVITE_FULL_NOTE,
    });
    expect(d.full).toHaveBeenCalledWith("abc234");
    expect(d.join).not.toHaveBeenCalled();
  });

  it("reports a circle that can't be fetched", async () => {
    const d = deps({
      fetch: vi.fn(async () => ({
        error: circleError("not-found"),
        ok: false as const,
      })),
    });
    await expect(resolveCircleLink("abc234", d)).resolves.toStrictEqual({
      kind: "failed",
      message: "This circle isn’t available any more.",
      retry: false,
    });
    expect(d.join).not.toHaveBeenCalled();
  });
});

describe("passages reached", () => {
  // Verses 6 to 8 have no passage in the source.
  const themed = [
    { from: 1, theme: "one", to: 5 },
    { from: 9, theme: "two", to: 20 },
    { from: 21, theme: "three", to: 110 },
  ];
  const at = (verse: number | null, verseEnd: number | null = null) =>
    passagePlace(themed, { surah: 18, verse, verseEnd }, 110);

  it("counts the passage the circle is on, gaps included", () => {
    expect(at(1, 5)).toStrictEqual({ number: 1, total: 4 });
    expect(at(6, 8)).toStrictEqual({ number: 2, total: 4 });
    expect(at(9, 20)).toStrictEqual({ number: 3, total: 4 });
  });

  it("places a verse inside a passage", () => {
    expect(at(30)).toStrictEqual({ number: 4, total: 4 });
  });

  it("says nothing when the place isn't known", () => {
    expect(at(null)).toBeNull();
    expect(at(200)).toBeNull();
    expect(passagePlace([], circle, 110)).toBeNull();
    expect(passagePlace(themed, circle, undefined)).toBeNull();
  });

  it("shows every row up to 30 passages, then only the current one", () => {
    expect(passageRows({ number: 9, total: 30 }, 6)).toHaveLength(5);
    expect(passageRows({ number: 12, total: 31 }, 6)).toStrictEqual([
      [7, 8, 9, 10, 11, 12],
    ]);
    expect(passageRows({ number: 31, total: 31 }, 6)).toStrictEqual([[31]]);
  });

  it("leads with the first owned circle that has a next week", () => {
    const own = { ...circle, code: "own234", verse: 1, verseEnd: 5 };
    const done = { ...circle, code: "end234", verse: 21, verseEnd: 110 };
    const all = new Map([[18, themed]]);
    const entries = circleEntries([circle], [done, own]);
    expect(leadCircle(entries, all, surahs)).toBe("own234");
    expect(leadCircle(circleEntries([circle], []), all, surahs)).toBeNull();
  });
});

describe("privacy copy", () => {
  it("keeps the agreed line", () => {
    expect(PRIVACY_LINE).toBe("Your reflections stay private.");
  });
});
