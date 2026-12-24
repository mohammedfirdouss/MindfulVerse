import { fetchJuzCounts } from "@mindfulverse/core/circleKhatm";
import type { JuzCounts } from "@mindfulverse/core/circleKhatm";
import { useEffect, useState } from "react";

interface Fetched {
  code: string;
  counts: JuzCounts | null;
}

/** A khatm circle's juz counts, refetched when the page becomes visible, and
 *  a way to show the counts a tick answered with. Null while loading, on
 *  error, without a code, or where the server has no khatm circles. */
export function useJuzCounts(
  code: string | null
): [JuzCounts | null, (counts: JuzCounts) => void] {
  const [fetched, setFetched] = useState<Fetched | null>(null);

  useEffect(() => {
    if (!code) {
      return;
    }
    let active = true;
    const load = () => {
      void fetchJuzCounts(code).then((counts) => {
        if (active) {
          setFetched({ code, counts });
        }
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        load();
      }
    };
    load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [code]);

  const set = (counts: JuzCounts) => {
    if (code) {
      setFetched({ code, counts });
    }
  };
  return [fetched?.code === code ? fetched.counts : null, set];
}
