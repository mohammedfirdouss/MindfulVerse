import { describe, expect, it } from "vitest";

import {
  REFLECTIONS_SHOWN,
  clampReflection,
  loadReflections,
  parseReflections,
  plainText,
  reflectionFromPost,
  verseReflectionsUrl,
} from "./reflections";
import type { Reflection, ReflectionsGet } from "./reflections";

const reflection = (id: string): Reflection => ({
  author: "Test Reader",
  body: "A made-up thought.",
  createdAt: "2026-01-02T03:04:05.000Z",
  id,
  url: `https://quranreflect.com/posts/${id}`,
  verified: false,
});

describe(plainText, () => {
  it("drops tags and keeps paragraphs", () => {
    expect(
      plainText(
        "<p>One <b>bold</b> line<br>next</p><p>Two &amp; &#39;three&#x27;</p>"
      )
    ).toBe("One bold line\nnext\n\nTwo & 'three'");
  });

  it("never turns text into markup", () => {
    expect(plainText("<script>alert(1)</script>&lt;b&gt;")).toBe("alert(1)<b>");
  });

  it("keeps a bare less-than sign and reads common entities", () => {
    expect(plainText("x < y and y > z &hellip; &rsquo;")).toBe(
      "x < y and y > z … ’"
    );
  });

  it("stays quick on a long run of odd characters", () => {
    const start = Date.now();
    plainText(`${"<".repeat(200_000)}${" \t".repeat(100_000)}x\n`);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it("evens out line endings and blank lines", () => {
    expect(plainText("  First\r\n\r\n\r\n\r\nSecond  \r\nthird \n")).toBe(
      "First\n\nSecond\nthird"
    );
  });
});

describe(reflectionFromPost, () => {
  it("names the author, falling back to the username", () => {
    const base = { body: "Text", createdAt: "2026-01-01T00:00:00Z", id: 12 };
    expect(
      reflectionFromPost({
        ...base,
        author: { firstName: " Test ", lastName: "Reader", verified: true },
      })
    ).toStrictEqual({
      author: "Test Reader",
      body: "Text",
      createdAt: "2026-01-01T00:00:00Z",
      id: "12",
      url: "https://quranreflect.com/posts/12",
      verified: true,
    });
    expect(
      reflectionFromPost({ ...base, author: { username: "reader12" } })?.author
    ).toBe("reader12");
    expect(reflectionFromPost({ ...base, author: null })?.author).toBe(
      "A QuranReflect reader"
    );
  });

  it("skips posts with no text or no usable id", () => {
    expect(reflectionFromPost({ body: "<p> </p>", id: 1 })).toBeNull();
    expect(reflectionFromPost({ body: "Text", id: "../1" })).toBeNull();
    expect(reflectionFromPost({ body: "Text" })).toBeNull();
  });
});

describe(parseReflections, () => {
  it("accepts the function's reply and keeps the first few", () => {
    const list = ["1", "2", "3", "4"].map(reflection);
    expect(parseReflections({ reflections: list })).toStrictEqual(
      list.slice(0, REFLECTIONS_SHOWN)
    );
  });

  it("refuses a link that isn't the post's own page", () => {
    expect(() =>
      parseReflections({
        reflections: [{ ...reflection("1"), url: "https://example.com/" }],
      })
    ).toThrow(TypeError);
    expect(() => parseReflections(null)).toThrow(TypeError);
  });
});

describe(verseReflectionsUrl, () => {
  it("links to QuranReflect's page for a verse or a range", () => {
    expect(verseReflectionsUrl(94, 5)).toBe(
      "https://quranreflect.com/?filters=94%3A5"
    );
    expect(verseReflectionsUrl(94, 5, 6)).toBe(
      "https://quranreflect.com/?filters=94%3A5-6"
    );
    expect(verseReflectionsUrl(2, 255, 255)).toBe(
      "https://quranreflect.com/?filters=2%3A255"
    );
  });
});

describe(clampReflection, () => {
  it("leaves a short reflection whole", () => {
    expect(clampReflection("One.\n\nTwo.", 50)).toStrictEqual(["One.", "Two."]);
  });

  it("cuts a long one at a word", () => {
    expect(
      clampReflection("Some words here.\n\nMore words follow", 24)
    ).toStrictEqual(["Some words here.", "More…"]);
  });
});

describe(loadReflections, () => {
  const fake = (status: number, body: unknown) => {
    const urls: string[] = [];
    const get: ReflectionsGet = async (url) => {
      urls.push(url);
      return { json: async () => body, ok: status === 200 };
    };
    return { get, urls };
  };

  it("asks about one verse and keeps the answer for the session", async () => {
    const { get, urls } = fake(200, { reflections: [reflection("7")] });
    const first = await loadReflections("https://fn.test", 94, 5, get);
    await loadReflections("https://fn.test", 94, 5, get);
    expect(first.map((r) => r.id)).toStrictEqual(["7"]);
    expect(urls).toStrictEqual(["https://fn.test/?surah=94&from=5&to=5"]);
  });

  it("does not keep a failure", async () => {
    const down = fake(502, {});
    await expect(
      loadReflections("https://fn.test", 2, 255, down.get)
    ).rejects.toThrow("Reflections request failed");
    const up = fake(200, { reflections: [] });
    await expect(
      loadReflections("https://fn.test", 2, 255, up.get)
    ).resolves.toStrictEqual([]);
  });
});
