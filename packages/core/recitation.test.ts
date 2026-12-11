import { describe, expect, it } from "vitest";

import {
  IDLE,
  ayahStartSeconds,
  hasRecitation,
  recite,
  recitedAt,
  recitationAudioUrl,
} from "./recitation";
import type { Recital, SurahRecitation } from "./recitation";

const timing: SurahRecitation = {
  ayahs: [
    [
      0,
      4000,
      [
        [1, 0, 1000],
        [2, 1000, 2500],
      ],
    ],
    [5000, 9000, [[1, 200, 3000]]],
    [9000, 12_000, []],
  ],
  duration: 12_000,
};

describe(recitedAt, () => {
  it("finds the ayah and word at a moment", () => {
    expect(recitedAt(timing, 1200)).toStrictEqual({ ayah: 1, words: [2] });
    expect(recitedAt(timing, 5300)).toStrictEqual({ ayah: 2, words: [1] });
  });

  it("stays on the last ayah begun between ayahs, with no word lit", () => {
    expect(recitedAt(timing, 4500)).toStrictEqual({ ayah: 1, words: [] });
  });

  it("starts at the next ayah exactly on its first moment", () => {
    expect(recitedAt(timing, 9000)).toStrictEqual({ ayah: 3, words: [] });
  });

  it("keeps the last ayah after the surah ends", () => {
    expect(recitedAt(timing, 99_000).ayah).toBe(3);
  });
});

describe(ayahStartSeconds, () => {
  it("gives where an ayah begins, in seconds", () => {
    expect(ayahStartSeconds(timing, 2)).toBe(5);
  });
});

describe(hasRecitation, () => {
  it("has every surah but Al-Baqarah", () => {
    expect(hasRecitation(1)).toBeTruthy();
    expect(hasRecitation(2)).toBeFalsy();
    expect(hasRecitation(114)).toBeTruthy();
    expect(hasRecitation(115)).toBeFalsy();
  });

  it("streams from Quran Foundation's server", () => {
    expect(recitationAudioUrl(55)).toBe(
      "https://download.quranicaudio.com/qdc/abdul_baset/murattal/55.mp3"
    );
  });
});

describe(recite, () => {
  const playing: Recital = { ayah: 3, status: "playing", words: [1] };

  it("starts loading at the chosen ayah, then plays", () => {
    const loading = recite(IDLE, { ayah: 3, type: "start" });
    expect(loading).toStrictEqual({ ayah: 3, status: "loading", words: [] });
    expect(recite(loading, { type: "playing" }).status).toBe("playing");
  });

  it("pauses and resumes in place", () => {
    const paused = recite(playing, { type: "paused" });
    expect(paused).toStrictEqual({ ayah: 3, status: "paused", words: [1] });
    expect(recite(paused, { type: "playing" })).toStrictEqual(playing);
  });

  it("keeps the same state when the word has not changed", () => {
    expect(recite(playing, { at: { ayah: 3, words: [1] }, type: "at" })).toBe(
      playing
    );
    expect(
      recite(playing, { at: { ayah: 4, words: [] }, type: "at" })
    ).toStrictEqual({ ayah: 4, status: "playing", words: [] });
  });

  it("ignores the player once stopped", () => {
    const stopped = recite(playing, { type: "stop" });
    expect(stopped).toBe(IDLE);
    expect(recite(stopped, { type: "paused" })).toBe(IDLE);
    expect(recite(stopped, { at: { ayah: 1, words: [] }, type: "at" })).toBe(
      IDLE
    );
  });

  it("says when it needs a connection", () => {
    expect(recite(playing, { type: "offline" }).status).toBe("offline");
    expect(recite(IDLE, { type: "failed" }).status).toBe("failed");
  });
});
