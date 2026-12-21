import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { surahNameInTime, verseShareText, verseUrl } from "./shareText";

const ayah = {
  arabic: "فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا",
  ayah: 5,
  surah: 94,
  translation: "So with hardship comes ease.",
};

describe(verseShareText, () => {
  it("gives the verse, its place, the credit and a link", () => {
    expect(verseShareText(ayah, "Ash-Sharh")).toBe(
      [
        "فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا",
        "",
        "So with hardship comes ease.",
        "",
        "Ash-Sharh 94:5, translated by Talal Itani (ClearQuran)",
        "https://mindfulverse.app/read/94?v=5",
      ].join("\n")
    );
  });

  it("goes without the surah's name when it is not known", () => {
    expect(verseShareText(ayah)).toContain("\n\nQur’an 94:5, translated by");
  });

  const shared = (translation: string) =>
    verseShareText({ ...ayah, translation }).split("\n\n")[1];

  it("closes a quotation that a later verse closes", () => {
    expect(shared("He said, “My Lord, put my heart at peace for me")).toBe(
      "He said, “My Lord, put my heart at peace for me”"
    );
  });

  it("opens a quotation that an earlier verse opened", () => {
    expect(shared("You are always watching over us.”")).toBe(
      "“You are always watching over us.”"
    );
  });

  it("opens one that ends with the wrong mark, as 26:17 does", () => {
    expect(shared("Let the Children of Israel go with us.'“")).toBe(
      "“Let the Children of Israel go with us.'“"
    );
  });

  it("leaves a finished quotation alone", () => {
    for (const whole of [
      "He said, “I am with you.” Then he left.",
      "They said, “The people say, `We believe.'“",
      "Say, travel through the earth.”",
      "So with hardship comes ease.",
    ]) {
      expect(shared(whole)).toBe(whole);
    }
  });

  it("changes no verse except for a quote mark at either end", () => {
    const odd: string[] = [];
    for (let surah = 1; surah <= 114; surah++) {
      const verses: { ayah: number; translation: string }[] = JSON.parse(
        readFileSync(
          new URL(
            `../../apps/web/public/data/quran/${surah}.json`,
            import.meta.url
          ),
          "utf-8"
        )
      );
      for (const { ayah: n, translation } of verses) {
        const allowed = [
          translation,
          `${translation}”`,
          `“${translation}`,
          `“${translation}”`,
        ];
        if (!allowed.includes(shared(translation) ?? "")) {
          odd.push(`${surah}:${n}`);
        }
      }
    }
    expect(odd).toStrictEqual([]);
  });

  it("links straight to the verse", () => {
    expect(verseUrl({ ayah: 69, surah: 4 })).toBe(
      "https://mindfulverse.app/read/4?v=69"
    );
  });
});

describe(surahNameInTime, () => {
  const list = [{ name: "An-Nisa", number: 4 }];

  it("returns the name when the list is ready", async () => {
    await expect(surahNameInTime(4, Promise.resolve(list))).resolves.toBe(
      "An-Nisa"
    );
  });

  it("gives up when the list is slow or fails", async () => {
    const never = new Promise<typeof list>(() => {});
    await expect(surahNameInTime(4, never, 5)).resolves.toBeUndefined();
    await expect(
      surahNameInTime(4, Promise.reject(new Error("offline")))
    ).resolves.toBeUndefined();
  });
});
