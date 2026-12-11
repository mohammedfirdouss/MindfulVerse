import { beforeEach, expect, test, vi } from "vitest";

import { enterApp, settleFrontPage, showsFrontPage } from "./frontPage";

const store = new Map<string, string>();
let blocked = false;
const guard = () => {
  if (blocked) {
    throw new Error("storage blocked");
  }
};
vi.stubGlobal("localStorage", {
  getItem: (k: string) => {
    guard();
    return store.get(k) ?? null;
  },
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    guard();
    return store.size;
  },
  setItem: (k: string, v: string) => {
    guard();
    store.set(k, v);
  },
});

beforeEach(() => {
  store.clear();
  blocked = false;
});

test("shows the front page on a device with nothing stored", () => {
  settleFrontPage();
  expect(showsFrontPage()).toBeTruthy();
});

test("keeps showing it across starts until the reader enters", () => {
  settleFrontPage();
  store.set("mindfulverse.visits.v1", '["2026-12-11"]');
  settleFrontPage();
  expect(showsFrontPage()).toBeTruthy();
  enterApp();
  settleFrontPage();
  expect(showsFrontPage()).toBeFalsy();
});

test("never shows it to a device that already holds MindfulVerse data", () => {
  store.set("mindfulverse.theme.v1", "dark");
  settleFrontPage();
  expect(showsFrontPage()).toBeFalsy();
});

test("ignores other sites' keys on the same origin", () => {
  store.set("someone-else", "1");
  settleFrontPage();
  expect(showsFrontPage()).toBeTruthy();
});

test("opens on Home when storage can't be read", () => {
  blocked = true;
  settleFrontPage();
  expect(showsFrontPage()).toBeFalsy();
});

test("stops showing it once data arrives from the old address", () => {
  settleFrontPage();
  store.set("mindfulverse.moved.v1", "2026-12-11T20:50:52.371Z");
  store.set("mindfulverse.journal.v1", "[]");
  settleFrontPage();
  expect(showsFrontPage()).toBeFalsy();
});
