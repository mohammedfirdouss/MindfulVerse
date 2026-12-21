import { describe, expect, it } from "vitest";

import { countWords, markShared, similarTo } from "./similar";
import type { SimilarVerses } from "./similar";

const join = (parts: { text: string }[]) => parts.map((p) => p.text).join("");

describe(similarTo, () => {
  const data: SimilarVerses = {
    "1:2": [
      ["37:182", [[1, 4]]],
      ["1:2", [[1, 4]]],
    ],
  };

  it("lists matches in order without the verse itself", () => {
    expect(similarTo(data, "1:2")).toStrictEqual([
      { shared: [[1, 4]], verseKey: "37:182" },
    ]);
  });

  it("has nothing for a verse with no matches", () => {
    expect(similarTo(data, "2:255")).toStrictEqual([]);
  });
});

describe(markShared, () => {
  it("marks a shared phrase as one run", () => {
    const parts = markShared("a b c d", [[2, 3]]);
    expect(parts).toStrictEqual([
      { shared: false, text: "a " },
      { shared: true, text: "b c" },
      { shared: false, text: " d" },
    ]);
  });

  it("skips the hizb mark when counting words", () => {
    const text = "۞ إِنَّ ٱللَّهَ لَا";
    const parts = markShared(text, [[1, 1]]);
    expect(parts.find((p) => p.shared)?.text).toBe("إِنَّ");
    expect(join(parts)).toBe(text);
  });

  it("keeps separate ranges apart", () => {
    const parts = markShared("a b c d e", [
      [1, 1],
      [4, 5],
    ]);
    expect(parts.filter((p) => p.shared).map((p) => p.text)).toStrictEqual([
      "a",
      "d e",
    ]);
  });

  it("never changes the text", () => {
    const text = "بِسۡمِ ٱللَّهِ  ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ";
    for (const ranges of [[], [[1, 4]], [[2, 2]], [[9, 12]]] as [
      number,
      number,
    ][][]) {
      expect(join(markShared(text, ranges))).toBe(text);
    }
  });
});

describe(countWords, () => {
  it("counts the words as markShared does, leaving out the rub mark", () => {
    expect(countWords("۞ a  b\nc ")).toBe(3);
  });
});
