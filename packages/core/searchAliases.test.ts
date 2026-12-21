import { describe, expect, it } from "vitest";

import { alsoSearch } from "./searchAliases";

describe(alsoSearch, () => {
  it("finds the translation's word for an Arabic name", () => {
    expect(alsoSearch("Musa")).toStrictEqual(["Moses"]);
    expect(alsoSearch("allah")).toStrictEqual(["God"]);
    expect(alsoSearch(" Ibrāhīm ")).toStrictEqual(["Abraham"]);
    expect(alsoSearch("Fir'awn")).toStrictEqual(["Pharaoh"]);
    expect(alsoSearch("Dhul-Qarnain")).toStrictEqual(["Zul-Qarnain"]);
    expect(alsoSearch("Jannah")).toStrictEqual(["Paradise", "Garden"]);
  });

  it("leaves other words alone", () => {
    expect(alsoSearch("Moses")).toStrictEqual([]);
    expect(alsoSearch("patience")).toStrictEqual([]);
    expect(alsoSearch("isaac")).toStrictEqual([]);
    expect(alsoSearch("")).toStrictEqual([]);
  });
});
