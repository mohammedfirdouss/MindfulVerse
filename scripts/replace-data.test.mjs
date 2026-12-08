import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { replaceData } from "./replace-data.mjs";

const noCheck = () => {};
let root;
let live;
let work;

const write = (dir, files) => {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
};
const contents = (dir) =>
  Object.fromEntries(
    readdirSync(dir, { recursive: true })
      .filter((file) => statSync(path.join(dir, file)).isFile())
      .sort()
      .map((file) => [file, readFileSync(path.join(dir, file), "utf-8")])
  );
const run = (build, check = noCheck) =>
  replaceData({ build, check, handmade: ["hand.json"], live, work });

const shipped = { "hand.json": "mine", "quran/1.json": "old" };

describe(replaceData, () => {
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "replace-data-"));
    live = path.join(root, "data");
    work = path.join(root, "work");
    write(live, shipped);
  });
  afterEach(() => rmSync(root, { force: true, recursive: true }));

  it("puts checked files in place, drops old ones and keeps handmade ones", () => {
    write(live, { "quran/999.json": "stale" });
    const changed = run(
      (dir) => write(dir, { "quran/1.json": "new", "quran/2.json": "two" }),
      (dir) => {
        expect(contents(dir)).toStrictEqual({
          "hand.json": "mine",
          "quran/1.json": "new",
          "quran/2.json": "two",
        });
        expect(contents(live)["quran/1.json"]).toBe("old");
      }
    );
    expect(changed).toStrictEqual([
      "quran/1.json",
      "quran/2.json",
      "quran/999.json",
    ]);
    expect(contents(live)).toStrictEqual({
      "hand.json": "mine",
      "quran/1.json": "new",
      "quran/2.json": "two",
    });
    expect(existsSync(work)).toBeFalsy();
  });

  it("does not touch the folder when nothing changed", () => {
    const before = statSync(live).ino;
    expect(run((dir) => write(dir, { "quran/1.json": "old" }))).toStrictEqual(
      []
    );
    expect(statSync(live).ino).toBe(before);
  });

  it("leaves the data alone when the build stops halfway", () => {
    expect(() =>
      run((dir) => {
        write(dir, { "quran/1.json": "half" });
        throw new Error("bad source");
      })
    ).toThrow("bad source");
    expect(contents(live)).toStrictEqual(shipped);
  });

  it("leaves the data alone when a check fails, and keeps the new files to compare", () => {
    let built;
    expect(() =>
      run(
        (dir) => write(dir, { "quran/1.json": "wrong" }),
        (dir) => {
          built = dir;
          throw new Error("check failed");
        }
      )
    ).toThrow("check failed");
    expect(contents(live)).toStrictEqual(shipped);
    expect(contents(built)["quran/1.json"]).toBe("wrong");
  });

  it("does not undo a handmade edit saved during the build", () => {
    expect(() =>
      run(
        (dir) => write(dir, { "quran/1.json": "new" }),
        () => write(live, { "hand.json": "edited" })
      )
    ).toThrow("hand.json");
    expect(contents(live)).toStrictEqual({ ...shipped, "hand.json": "edited" });
  });

  it("puts the old data back if the last run was killed during the swap", () => {
    mkdirSync(work);
    renameSync(live, path.join(work, "previous"));
    expect(() =>
      run(() => {
        throw new Error("bad source");
      })
    ).toThrow("bad source");
    expect(contents(live)).toStrictEqual(shipped);
  });
});
