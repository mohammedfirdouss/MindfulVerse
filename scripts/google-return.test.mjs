// The Android app's Google sign-in comes back through a page on the website.
// The website's service worker must leave that page to the network, or it
// shows the web app in its place.
import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf-8");

const page = /`\$\{SITE_ORIGIN\}(\/[^`]+)`/u.exec(
  read("apps/mobile/src/session.ts")
)?.[1];
const denylist = (
  /denylist: \[([\s\S]*?)\]/u.exec(read("apps/web/src/sw.ts"))?.[1] ?? ""
).replaceAll(/^\s*\/\/.*$/gmu, "");
const skipped = [...denylist.matchAll(/\/(\^[^\n]*?)\/u/gu)].map(
  ([, source]) => new RegExp(source, "u")
);

describe("the page that hands Google sign-in to the app", () => {
  it("is a file on the website", () => {
    expect(page).toBeDefined();
    expect(
      existsSync(new URL(`../apps/web/public${page}`, import.meta.url))
    ).toBeTruthy();
  });

  it("is not rewritten to the web app by Vercel", () => {
    const { rewrites } = JSON.parse(read("vercel.json"));
    const rewritten = rewrites.some(({ source }) =>
      new RegExp(`^${source}$`, "u").test(page ?? "")
    );
    expect(rewritten).toBeFalsy();
  });

  it("is skipped by the service worker's app fallback", () => {
    expect(skipped.length).toBeGreaterThan(0);
    expect(skipped.some((re) => re.test(page ?? ""))).toBeTruthy();
    expect(skipped.some((re) => re.test("/read/2"))).toBeFalsy();
  });
});
