import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Pages load their content after mounting; this is how long to wait for it.
const RESTORE_LIMIT_MS = 4000;
// Safari can shift a page just after it moves; other browsers correct that.
const SETTLE_MS = 800;
const TOP_SETTLE_MS = 200;
const STORE_KEY = "mindfulverse.scrollPlaces.v1";
const USER_MOVES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/** The router names every entry that was opened by an address "default". */
const entryId = (key: string, address: string): string =>
  key === "default" ? address : key;

/** The places from before a reload, which the browser no longer restores. */
function readPlaces(): Map<string, number> {
  let kept = new Map<string, number>();
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "");
    kept = new Map(value as [string, number][]);
  } catch {
    // Nothing stored or readable, or storage is blocked.
  }
  const [load] = performance.getEntriesByType(
    "navigation"
  ) as PerformanceNavigationTiming[];
  if (load?.type === "navigate") {
    // An address opened afresh starts at the top, even if seen before.
    const { hash, pathname, search } = window.location;
    kept.delete(pathname + search + hash);
  }
  return kept;
}

function savePlaces(): void {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify([...places]));
  } catch {
    // Storage is blocked: a reload starts at the top.
  }
}

/** How far down each history entry was left. */
const places = readPlaces();
let stopHolding: (() => void) | null = null;
let restoring = false;
let returning = false;

/** True on a page reached by Back or Forward that goes to its old place, so a
 *  ?v= link must not jump to its verse again. False once that place can't be
 *  reached. */
export const isReturning = (): boolean => returning;

/** Move with `go`, and again whenever the page shifts, until `go` has settled,
 *  the person moves, or the wait is over. `go` says if it got there. */
function hold(go: () => boolean, limit: number, settle = SETTLE_MS): void {
  stopHolding?.();
  let arrived = false;
  const move = () => {
    if (go() && !arrived) {
      arrived = true;
      restoring = false;
      window.clearTimeout(timer);
      timer = window.setTimeout(stop, settle);
    }
  };
  const observer = new ResizeObserver(move);
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    window.removeEventListener("scroll", move);
    for (const type of USER_MOVES) {
      window.removeEventListener(type, stop);
    }
    if (!arrived) {
      returning = false;
    }
    restoring = false;
    stopHolding = null;
  };
  let timer = window.setTimeout(stop, limit);
  stopHolding = stop;
  window.addEventListener("scroll", move, { passive: true });
  for (const type of USER_MOVES) {
    window.addEventListener(type, stop, { passive: true });
  }
  const content = document.querySelector("#main-content");
  if (content) {
    observer.observe(content);
  }
  move();
}

function restore(top: number): void {
  stopHolding?.();
  restoring = true;
  hold(() => {
    window.scrollTo(0, top);
    return Math.abs(window.scrollY - top) <= 1;
  }, RESTORE_LIMIT_MS);
}

/** Go to the top and stay there: for a new page, or a page's new step. */
export function scrollToTop(): void {
  hold(
    () => {
      window.scrollTo(0, 0);
      return true;
    },
    TOP_SETTLE_MS,
    TOP_SETTLE_MS
  );
}

/** Open a verse link at its verse. */
export function scrollToVerse(verse: HTMLElement): void {
  hold(() => {
    verse.scrollIntoView({ block: "start" });
    return true;
  }, SETTLE_MS);
}

/** A new page starts at the top; Back and Forward return to where each page
 *  was left. The router's own ScrollRestoration needs a data router, and the
 *  browser's gives up before the content has loaded. */
export function useScrollPlace(): void {
  const { hash, key, pathname, search } = useLocation();
  const id = entryId(key, pathname + search + hash);
  const action = useNavigationType();
  const current = useRef<{ id: string; pathname: string } | null>(null);

  useLayoutEffect(() => {
    window.history.scrollRestoration = "manual";
    const remember = () => {
      if (current.current && !restoring) {
        places.set(current.current.id, window.scrollY);
      }
    };
    window.addEventListener("scroll", remember, { passive: true });
    window.addEventListener("pagehide", savePlaces);
    return () => {
      window.history.scrollRestoration = "auto";
      window.removeEventListener("scroll", remember);
      window.removeEventListener("pagehide", savePlaces);
      stopHolding?.();
    };
  }, []);

  useLayoutEffect(() => {
    const previous = current.current;
    // Closing a sheet comes back to the same entry.
    if (previous?.id === id) {
      return;
    }
    current.current = { id, pathname };
    stopHolding?.();
    const samePage = previous?.pathname === pathname;
    // A # link, such as "Skip to main content", also counts as POP.
    const hashLink = samePage && key === "default" && hash !== "";
    // A verse link opened or reloaded goes to its verse.
    const verseLink = !previous && new URLSearchParams(search).has("v");
    const place =
      action === "POP" && !hashLink && !verseLink ? places.get(id) : undefined;
    returning = place !== undefined && place > 0;
    if (place !== undefined) {
      restore(place);
    } else if (samePage) {
      // In-page query changes (?v=, ?set=, ?q=) stay where they are.
      places.set(id, window.scrollY);
    } else if (previous) {
      scrollToTop();
    }
  }, [id, key, pathname, search, hash, action]);
}
