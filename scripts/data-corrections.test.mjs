import { describe, expect, it } from "vitest";

import { surahName, tidyIntroduction } from "./data-corrections.mjs";

describe(surahName, () => {
  it("corrects surah 21 and leaves the others alone", () => {
    expect(surahName(21, "Al-Anbya")).toBe("Al-Anbiya");
    expect(surahName(22, "Al-Hajj")).toBe("Al-Hajj");
  });
});

describe(tidyIntroduction, () => {
  it.each([
    ["accept Islam ; on", "accept Islam; on"],
    ['test him :"Why', 'test him: "Why'],
    ["how long ,it may", "how long, it may"],
    ['such conspiracies ?" Then', 'such conspiracies?" Then'],
    ["in Muslim :\n\nThen", "in Muslim:\n\nThen"],
  ])("moves the stray space in %j", (source, tidy) => {
    expect(tidyIntroduction(1, source)).toBe(tidy);
  });

  it("leaves tidy text and line breaks alone", () => {
    const text = 'At 10:30, he said: "Yes."\n\n\r\nThen (2:255) - and so on...';
    expect(tidyIntroduction(1, text)).toBe(text);
  });

  it("fixes the one-off slips in the surah they belong to", () => {
    expect(tidyIntroduction(18, "Companions of' the Cave")).toBe(
      "Companions of the Cave"
    );
    expect(tidyIntroduction(53, "minor errors.'' .\n\nThirdly")).toBe(
      "minor errors.''\n\nThirdly"
    );
  });

  it("stops when a one-off slip is no longer in the source", () => {
    expect(() => tidyIntroduction(18, "Companions of the Cave")).toThrow(
      "surah 18"
    );
  });
});
