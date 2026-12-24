import { describe, expect, it } from "vitest";

import { isRemotePath, remoteUrl } from "./remotePaths";

describe(isRemotePath, () => {
  it("fetches as-Sa'di's surahs and bundles everything else", () => {
    expect(isRemotePath("tafsir-saadi/2.json")).toBeTruthy();
    expect(isRemotePath("tafsir-saadi-index.json")).toBeFalsy();
    expect(isRemotePath("tafsir/2.json")).toBeFalsy();
    expect(isRemotePath("quran/2.json")).toBeFalsy();
  });
});

describe(remoteUrl, () => {
  it("joins the base and the path with one slash", () => {
    expect(
      remoteUrl("https://mindfulverse.app/data", "tafsir-saadi/2.json")
    ).toBe("https://mindfulverse.app/data/tafsir-saadi/2.json");
    expect(
      remoteUrl("http://localhost:8083/data/", "tafsir-saadi/1.json")
    ).toBe("http://localhost:8083/data/tafsir-saadi/1.json");
  });
});
