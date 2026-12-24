import { fetchCircleReads } from "@mindfulverse/core/circleReads";
import type { CircleReads } from "@mindfulverse/core/circleReads";
import {
  fetchCircleMemberCount,
  fetchCircleWeekCount,
} from "@mindfulverse/core/circles";
import { useEffect, useState } from "react";

interface Fetched {
  code: string;
  members: number | null;
  reflected: number | null;
  reads: CircleReads | null;
}

export interface CircleCounts {
  members: number | null;
  reflected: number | null;
  /** How many have read this week's verses; only asked for `withReads`, and
   *  null where the server doesn't have it yet. */
  reads: CircleReads | null;
  /** Shows the count a tick answered with, until the next refetch. */
  setReads: (reads: CircleReads) => void;
}

/** The circle's member count and weekly reflection count (and, with
 *  `withReads`, its read count), refetched when the page becomes visible.
 *  Nulls while loading, on error, or without a code. */
export function useCircleCounts(
  code: string | null,
  { withReads = false }: { withReads?: boolean } = {}
): CircleCounts {
  const [fetched, setFetched] = useState<Fetched | null>(null);

  useEffect(() => {
    if (!code) {
      return;
    }
    let active = true;
    const load = () => {
      void Promise.all([
        fetchCircleMemberCount(code),
        fetchCircleWeekCount(code),
        withReads ? fetchCircleReads(code) : null,
      ]).then(([members, reflected, reads]) => {
        if (active) {
          setFetched({ code, members, reads, reflected });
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
  }, [code, withReads]);

  const setReads = (reads: CircleReads) => {
    if (code) {
      setFetched((f) =>
        f && f.code === code
          ? { ...f, reads }
          : { code, members: null, reads, reflected: null }
      );
    }
  };

  return fetched && fetched.code === code
    ? { ...fetched, setReads }
    : { members: null, reads: null, reflected: null, setReads };
}
