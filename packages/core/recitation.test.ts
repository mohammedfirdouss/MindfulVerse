import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_RECITER,
  IDLE,
  RecitationError,
  ayahStartSeconds,
  getReciter,
  loadRecitation,
  parseRecitation,
  recitationCredit,
  recite,
  recitedAt,
  saveReciter,
  timeEveryWord,
} from "./recitation";
import type { RecitationGet, Recital, SurahRecitation } from "./recitation";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
});

const timing: SurahRecitation = {
  audio:
    "https://download.quranicaudio.com/qdc/khalil_al_husary/murattal/1.mp3",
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

describe(timeEveryWord, () => {
  // An ayah of 5 words, 10 s long, timed only as far as word 3, with a
  // stray timing for word 1 after it.
  const short: SurahRecitation = {
    audio: timing.audio,
    ayahs: [
      [
        0,
        10_000,
        [
          [1, 0, 2000],
          [2, 2000, 3000],
          [3, 4000, 6000],
          [1, 6000, 6500],
        ],
      ],
    ],
  };
  const full = timeEveryWord(short, [5]);
  const litAt = (ms: number) => recitedAt(full, ms).words;

  it("lights the words left untimed in turn, through to the ayah's end", () => {
    expect(litAt(5000)).toStrictEqual([3]);
    expect(litAt(7000)).toStrictEqual([4]);
    expect(litAt(9500)).toStrictEqual([5]);
    expect(recitedAt(short, 9500).words).toStrictEqual([]);
  });

  it("keeps the timings before the last timed word", () => {
    expect(litAt(1000)).toStrictEqual([1]);
    expect(litAt(2500)).toStrictEqual([2]);
    expect(litAt(3500)).toStrictEqual([]);
  });

  it("leaves an ayah timed to its last word, or not timed at all, alone", () => {
    expect(timeEveryWord(short, [3])).toStrictEqual(short);
    expect(timeEveryWord(timing, [2, 1, 4])).toStrictEqual(timing);
  });
});

describe(ayahStartSeconds, () => {
  it("gives where an ayah begins, in seconds", () => {
    expect(ayahStartSeconds(timing, 2)).toBe(5);
  });
});

describe("the reciter", () => {
  it("is al-Husary until another is chosen, then remembered", () => {
    expect(getReciter()).toBe(DEFAULT_RECITER);
    expect(DEFAULT_RECITER).toBe("husary");
    saveReciter("sudais");
    expect(getReciter()).toBe("sudais");
    localStorage.setItem("mindfulverse.reciter.v1", "abdulbasit");
    expect(getReciter()).toBe("husary");
  });

  it("is credited with Quran Foundation", () => {
    expect(recitationCredit("husary")).toBe(
      "Recitation by Mahmoud Khalil al-Husary (murattal), from Quran Foundation"
    );
  });
});

describe(parseRecitation, () => {
  it("accepts the function's reply", () => {
    expect(parseRecitation(timing)).toBe(timing);
  });

  it("refuses audio from anywhere else, or a broken shape", () => {
    expect(() =>
      parseRecitation({ ...timing, audio: "https://example.com/1.mp3" })
    ).toThrow(TypeError);
    expect(() => parseRecitation({ ...timing, ayahs: [[0, "x", []]] })).toThrow(
      TypeError
    );
    expect(() => parseRecitation(null)).toThrow(TypeError);
  });
});

describe(loadRecitation, () => {
  const reply = (status: number, body: unknown) =>
    (async () => Response.json(body, { status })) as RecitationGet;
  const problem = async (p: Promise<unknown>) =>
    p.then(
      () => "none",
      (error: unknown) =>
        error instanceof RecitationError ? error.problem : "other"
    );

  it("asks the function once per reciter and surah", async () => {
    let calls = 0;
    const get = (async (url: string) => {
      calls += 1;
      expect(url).toBe("https://fn.test/?reciter=minshawi&surah=1");
      return Response.json(timing);
    }) as RecitationGet;
    await loadRecitation("https://fn.test", "minshawi", 1, [], get);
    await expect(
      loadRecitation("https://fn.test", "minshawi", 1, [], get)
    ).resolves.toStrictEqual(timing);
    expect(calls).toBe(1);
  });

  it("times every word of the text", async () => {
    const short: SurahRecitation = {
      ...timing,
      ayahs: [[0, 4000, [[1, 0, 1000]]]],
    };
    const loaded = await loadRecitation(
      "https://fn.test",
      "shuraym",
      3,
      [2],
      reply(200, short)
    );
    expect(loaded.ayahs[0]?.[2]).toStrictEqual([
      [1, 0, 2000],
      [2, 2000, 4000],
    ]);
  });

  it("says what went wrong, and tries again next time", async () => {
    await expect(
      problem(
        loadRecitation("https://fn.test", "sudais", 2, [], reply(404, {}))
      )
    ).resolves.toBe("unavailable");
    await expect(
      problem(
        loadRecitation("https://fn.test", "sudais", 2, [], reply(502, {}))
      )
    ).resolves.toBe("failed");
    await expect(
      problem(
        loadRecitation("https://fn.test", "sudais", 2, [], reply(200, {}))
      )
    ).resolves.toBe("failed");
    const down = (async () => {
      throw new TypeError("Failed to fetch");
    }) as RecitationGet;
    await expect(
      problem(loadRecitation("https://fn.test", "sudais", 2, [], down))
    ).resolves.toBe("offline");
    await expect(
      problem(
        loadRecitation("https://fn.test", "sudais", 2, [], reply(200, timing))
      )
    ).resolves.toBe("none");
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
    expect(recite(playing, { type: "unavailable" }).status).toBe("unavailable");
  });
});
