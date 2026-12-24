// The anonymous "5 in <circle>, 3 reflected this week." line (no name where
// the circle is already named above it), and on the Circles screen how many
// have read this week's verses, fetched when the screen gains focus, at most
// once every two minutes per circle; in between the last answer is shown.
// Null while loading, on error, or when neither count reaches two.
import { fetchJuzCounts } from "@mindfulverse/core/circleKhatm";
import type { JuzCounts } from "@mindfulverse/core/circleKhatm";
import { fetchCircleReads } from "@mindfulverse/core/circleReads";
import type { CircleReads } from "@mindfulverse/core/circleReads";
import {
  fetchCircleMemberCount,
  fetchCircleWeekCount,
} from "@mindfulverse/core/circles";
import type { Circle } from "@mindfulverse/core/circles";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { circleCountText } from "../Home/weekModel";
import { createThrottle } from "./throttle";

export interface CircleCounts {
  members: number | null;
  reflected: number | null;
}

// Shared by every screen showing a count, so Home and Circles don't each ask.
const throttle = createThrottle();
const lastCounts = new Map<string, Promise<CircleCounts>>();
// The read count is asked for only where the tick is, with its own throttle.
const readsThrottle = createThrottle();
const lastReads = new Map<string, Promise<CircleReads | null>>();
// A khatm circle's juz counts, shared by Home and Circles.
const juzThrottle = createThrottle();
const lastJuz = new Map<string, Promise<JuzCounts | null>>();

async function fetchCounts(code: string): Promise<CircleCounts> {
  const [members, reflected] = await Promise.all([
    fetchCircleMemberCount(code),
    fetchCircleWeekCount(code),
  ]);
  return { members, reflected };
}

/** Asks for `code` through `cache` when `due`, then shows the last answer. */
function useThrottled<T>(
  code: string | null,
  due: (key: string, now: number) => boolean,
  cache: Map<string, Promise<T>>,
  fetch: (code: string) => Promise<T>
): [{ code: string; value: T } | undefined, (value: T) => void] {
  const [got, setGot] = useState<{ code: string; value: T }>();

  useFocusEffect(
    useCallback(() => {
      if (!code) {
        return;
      }
      if (due(code, Date.now())) {
        cache.set(code, fetch(code));
      }
      let alive = true;
      void cache.get(code)?.then((value) => {
        if (alive) {
          setGot({ code, value });
        }
      });
      return () => {
        alive = false;
      };
    }, [code, due, cache, fetch])
  );

  const set = useCallback(
    (value: T) => {
      if (code) {
        cache.set(code, Promise.resolve(value));
        setGot({ code, value });
      }
    },
    [code, cache]
  );
  // An answer fetched for a previous circle is never shown for this one.
  return [got?.code === code ? got : undefined, set];
}

const countsDue = throttle.due;
const readsDue = readsThrottle.due;
const juzDue = juzThrottle.due;

/** How many have read each juz of a khatm circle, and a way to show the
 *  counts a tick answered with. Null where the server has no khatm circles. */
export function useJuzCounts(
  code: string | null
): [JuzCounts | null, (counts: JuzCounts) => void] {
  const [got, set] = useThrottled(code, juzDue, lastJuz, fetchJuzCounts);
  return [got?.value ?? null, set];
}

export function useCircleCounts(code: string | null): CircleCounts {
  const [got] = useThrottled(code, countsDue, lastCounts, fetchCounts);
  return got?.value ?? { members: null, reflected: null };
}

/** How many have read this week's verses, and a way to show the count a tick
 *  answered with. Null where the server doesn't have it yet. */
export function useCircleReads(
  code: string | null
): [CircleReads | null, (reads: CircleReads) => void] {
  const [got, set] = useThrottled(code, readsDue, lastReads, fetchCircleReads);
  return [got?.value ?? null, set];
}

export function useCircleCountLine(
  circle: Pick<Circle, "code" | "name"> | null,
  { named = true }: { named?: boolean } = {}
): string | null {
  const { members, reflected } = useCircleCounts(circle?.code ?? null);
  return circleCountText(circle, members, reflected, named);
}
