import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Pages load their content after mounting; this is how long to wait for it.
const RESTORE_LIMIT_MS = 4000;
const STORE_KEY = "mindfulverse.scrollPlaces.v1";
const USER_MOVES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/** The router names every entry that was opened by an address "default". */
const entryId = (key: string, pathname: string, search: string): string =>
  key === "default" ? pathname + search : key;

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
    kept.delete(window.location.pathname + window.location.search);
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
let stopRestoring: (() => void) | null = null;
let returning = false;

/** True on a page reached by Back or Forward that goes to its old place, so a
 *  ?v= link must not jump to its verse again. */
export const isReturning = (): boolean => returning;

/** Keep going to `top` as the page grows, until it is reached, the person
 *  moves, or the wait is over. */
function restore(top: number): void {
  const go = () => {
    window.scrollTo(0, top);
    if (Math.abs(window.scrollY - top) <= 1) {
      stopRestoring?.();
    }
  };
  const observer = new ResizeObserver(go);
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    for (const type of USER_MOVES) {
      window.removeEventListener(type, stop);
    }
    stopRestoring = null;
  };
  const timer = window.setTimeout(stop, RESTORE_LIMIT_MS);
  stopRestoring = stop;
  for (const type of USER_MOVES) {
    window.addEventListener(type, stop, { passive: true });
  }
  const content = document.querySelector("#main-content");
  if (content) {
    observer.observe(content);
  }
  go();
}

/** Go to the top and stay there, for a page that moves to a new step. */
export function scrollToTop(): void {
  stopRestoring?.();
  window.scrollTo(0, 0);
}

/** A new page starts at the top; Back and Forward return to where each page
 *  was left. The router's own ScrollRestoration needs a data router, and the
 *  browser's gives up before the content has loaded. */
export function useScrollPlace(): void {
  const { key, pathname, search } = useLocation();
  const id = entryId(key, pathname, search);
  const action = useNavigationType();
  const current = useRef<{ id: string; pathname: string } | null>(null);

  useLayoutEffect(() => {
    window.history.scrollRestoration = "manual";
    const remember = () => {
      if (current.current && !stopRestoring) {
        places.set(current.current.id, window.scrollY);
      }
    };
    window.addEventListener("scroll", remember, { passive: true });
    window.addEventListener("pagehide", savePlaces);
    return () => {
      window.history.scrollRestoration = "auto";
      window.removeEventListener("scroll", remember);
      window.removeEventListener("pagehide", savePlaces);
      stopRestoring?.();
    };
  }, []);

  useLayoutEffect(() => {
    const previous = current.current;
    // Closing a sheet comes back to the same entry.
    if (previous?.id === id) {
      return;
    }
    current.current = { id, pathname };
    stopRestoring?.();
    const place = action === "POP" ? places.get(id) : undefined;
    returning = place !== undefined && place > 0;
    if (place !== undefined) {
      restore(place);
    } else if (previous?.pathname === pathname) {
      // In-page query changes (?v=, ?set=, ?q=) stay where they are.
      places.set(id, window.scrollY);
    } else {
      window.scrollTo(0, 0);
    }
  }, [id, pathname, action]);
}
