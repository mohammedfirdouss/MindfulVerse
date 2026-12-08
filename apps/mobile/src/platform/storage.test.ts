import { clearDrafts } from "@mindfulverse/core/drafts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { installLocalStorage, kv } from "./storage";

afterEach(() => void vi.unstubAllGlobals());

describe(installLocalStorage, () => {
  it("lists its keys, so every draft can be cleared", () => {
    vi.stubGlobal("localStorage", undefined);
    installLocalStorage();
    localStorage.setItem("mindfulverse.checkinDraft.v1", "a");
    localStorage.setItem("mindfulverse.theme.v1", "dark");
    localStorage.setItem("mindfulverse.tadabburDrafts.v1:2", "b");
    localStorage.setItem("mindfulverse.sessionDraft.v1:x", "c");
    expect(localStorage).toHaveLength(4);
    clearDrafts();
    expect(kv.getAllKeys()).toStrictEqual(["mindfulverse.theme.v1"]);
    expect(localStorage.key(1)).toBeNull();
  });
});
