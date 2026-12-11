// Whether "/" opens on the front page. Only a device that held nothing of
// MindfulVerse the first time the app started sees it, and only until it
// enters the app. Anything already stored means a returning reader.
import { MOVED_KEY, readStore } from "./move";

const FRONT_PAGE_KEY = "mindfulverse.frontPage.v1";

type FrontPage = "showing" | "entered";

/** Paths that show the front page; every other path is inside the app. */
export const FRONT_PATHS = new Set(["/", "/welcome"]);

function write(state: FrontPage): void {
  try {
    localStorage.setItem(FRONT_PAGE_KEY, state);
  } catch {
    /* private mode: the app opens on Home */
  }
}

/** Run once at start, before anything else is stored. Settles once per device. */
export function settleFrontPage(): void {
  try {
    const state = localStorage.getItem(FRONT_PAGE_KEY);
    // Data carried over from the old address means a returning reader.
    if (state === "showing" && localStorage.getItem(MOVED_KEY) !== null) {
      write("entered");
    }
    if (state !== null) {
      return;
    }
    const isNew = Object.keys(readStore()).length === 0;
    write(isNew ? "showing" : "entered");
  } catch {
    /* unreadable storage: never show it */
  }
}

export function showsFrontPage(): boolean {
  try {
    return localStorage.getItem(FRONT_PAGE_KEY) === "showing";
  } catch {
    return false;
  }
}

export function enterApp(): void {
  write("entered");
}
