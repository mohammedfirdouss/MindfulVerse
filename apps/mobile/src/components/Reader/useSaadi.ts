import { loadSaadiIndex, loadSurahSaadi } from "@mindfulverse/core/data";
import type { SurahSaadi } from "@mindfulverse/core/types";
import { useEffect, useState } from "react";

import type { TafsirIndex } from "./commentary";

/** As-Sa'di's groups per surah (bundled, ~6 KB), read once `enabled`, so a
 *  heading can name the verses explained together before the text opens.
 *  `index` is undefined while reading, null when it can't be read; `retry`
 *  reads it again after that. */
export function useSaadiIndex(enabled: boolean): {
  index: TafsirIndex | null | undefined;
  retry: () => void;
} {
  const [index, setIndex] = useState<TafsirIndex | null>();

  useEffect(() => {
    if (!enabled || index !== undefined) {
      return;
    }
    let live = true;
    loadSaadiIndex()
      .then((i) => live && setIndex(i))
      .catch(() => live && setIndex(null));
    return () => {
      live = false;
    };
  }, [enabled, index]);

  return { index, retry: () => setIndex(undefined) };
}

type SurahStatus =
  | { kind: "idle" | "loading" | "failed" }
  | { kind: "ready"; data: SurahSaadi };

/** One surah of as-Sa'di, fetched the first time `wanted` is true (from the
 *  website, then kept on the phone). `retry` tries again after a failure. */
export function useSaadiSurah(surah: number, wanted: boolean) {
  const [status, setStatus] = useState<SurahStatus>({ kind: "idle" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!wanted) {
      return;
    }
    let live = true;
    setStatus({ kind: "loading" });
    loadSurahSaadi(surah)
      .then((data) => live && setStatus({ data, kind: "ready" }))
      .catch(() => live && setStatus({ kind: "failed" }));
    return () => {
      live = false;
    };
  }, [surah, wanted, attempt]);

  return { retry: () => setAttempt((n) => n + 1), status };
}
