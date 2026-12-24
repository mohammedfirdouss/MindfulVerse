// How an as-Sa'di entry becomes paragraphs: the words never change.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { entryLetters, lettersOf, saadiEntry, writeSaadi } from "./saadi.mjs";

const QUOTE = (text) => `<span class="arabic qpc-hafs brown">${text}</span>`;
const DIV = (html) =>
  `<div lang="ar" class="ar ">\n${html}                </div>`;

describe(saadiEntry, () => {
  it("keeps the Qur'an, quoted words and verse numbers apart", () => {
    const html = DIV(
      `${QUOTE("{1}")} أي: لأن لفظ <span class="brown">«اسم»</span> مفرد ${QUOTE("{الله}")}: هو`
    );
    expect(saadiEntry(html)).toStrictEqual({
      text: [
        [["{1}"], " أي: لأن لفظ ", ["«اسم»"], " مفرد ", ["{الله}"], ": هو"],
      ],
    });
  });

  it("wraps indented lines and breaks at lines that start at the edge", () => {
    const html = DIV(
      `السكوت عن\n                        التعرُّض لمعناها.<span class="blue">\nوتضمنت إثبات:</span> النبوة`
    );
    expect(saadiEntry(html).text).toStrictEqual([
      ["السكوت عن التعرُّض لمعناها."],
      ["وتضمنت إثبات: النبوة"],
    ]);
  });

  it("sets the surah's opening lines apart, and only those", () => {
    const html = `<p>\n      وهي مدنية\n    </p><p>\n   تقدم الكلام على البسملة.\n  </p>${DIV("أما الحروف")}<p>* * *</p>`;
    expect(saadiEntry(html)).toStrictEqual({
      intro: [["وهي مدنية"], ["تقدم الكلام على البسملة."]],
      text: [["أما الحروف"], ["* * *"]],
    });
    // The printed edition's volume heading opens a surah too.
    expect(
      saadiEntry(
        `<p lang="ar" class="ar ">المجلد الثالث من تيسير الرحمن\nلجامعه</p><p>مكية</p>${DIV("تفسير")}`
      )
    ).toStrictEqual({
      intro: [["المجلد الثالث من تيسير الرحمن"], ["لجامعه"], ["مكية"]],
      text: [["تفسير"]],
    });
    // Any other paragraph marked as Arabic text is commentary.
    expect(saadiEntry(`<p lang="ar" class="ar ">هذا تنويه</p>`)).toStrictEqual({
      text: [["هذا تنويه"]],
    });
  });

  it("refuses markup it does not know", () => {
    expect(() => saadiEntry("<b>x</b>")).toThrow("Unknown tag");
    expect(() => saadiEntry("<span>x")).toThrow("never closed");
    expect(() => saadiEntry("x</span>")).toThrow("closes nothing");
  });

  it("spells out every letter of the source", () => {
    const html = `<p>وهي مكية</p>${DIV(`وقوله ${QUOTE("{إياك نعبد}")} أي:<span class="blue">\nفكأنه يقول:</span> نعبدك`)}`;
    expect(entryLetters(saadiEntry(html))).toBe(lettersOf(html));
  });
});

describe(writeSaadi, () => {
  const write = (source) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "saadi-"));
    try {
      writeSaadi(source, dir);
      return JSON.parse(
        fs.readFileSync(path.join(dir, "tafsir-saadi-index.json"), "utf-8")
      );
    } finally {
      fs.rmSync(dir, { force: true, recursive: true });
    }
  };
  const everySurah = (extra) => {
    const source = {};
    for (let n = 1; n <= 114; n++) {
      source[`${n}:1`] = { text: DIV("تفسير") };
    }
    return { ...source, ...extra };
  };

  it("indexes the verse that starts each group", () => {
    const index = write(
      everySurah({
        "1:1": { ayah_keys: ["1:1", "1:2"], text: DIV("أ") },
        "1:2": "1:1",
        "1:3": { text: DIV("ب") },
      })
    );
    expect(index[1]).toStrictEqual([1, 3]);
  });

  it("refuses a group that is not one unbroken run of verses", () => {
    expect(() =>
      write(everySurah({ "1:2": { text: DIV("أ") }, "1:3": "1:1" }))
    ).toThrow("points to 1:1, not 1:2");
    expect(() =>
      write(
        everySurah({ "1:1": { ayah_keys: ["1:1", "1:2"], text: DIV("أ") } })
      )
    ).toThrow("lists 1:1,1:2 but covers 1:1");
  });
});
