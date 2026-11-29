// The stored plan and today's date, re-read whenever the screen regains focus
// or a sync lands, plus where each juz begins (for "Read juz n").
import { loadDivisions } from "@mindfulverse/core/data";
import { getKhatm, today } from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import type { Division } from "@mindfulverse/core/types";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { verseHref } from "../Reader/IndexRows";
import { juzStart } from "./khatmModel";

export function useKhatm(): {
  plan: KhatmPlan | null;
  day: string;
  refresh: () => void;
} {
  const [plan, setPlan] = useState<KhatmPlan | null>(getKhatm);
  const [day, setDay] = useState(today);
  const refresh = useCallback(() => {
    setPlan(getKhatm());
    setDay(today());
  }, []);
  useFocusEffect(refresh);
  useEffect(
    () =>
      onSyncStatus((s) => {
        if (s === "synced") {
          refresh();
        }
      }),
    [refresh]
  );
  return { day, plan, refresh };
}

/** A link for "Read juz n": the reader at the juz's first verse, or the Read
 *  tab's juz list until divisions load. */
export function useJuzHref() {
  const [juz, setJuz] = useState<Division[]>([]);
  useEffect(() => {
    let active = true;
    loadDivisions()
      .then((d) => {
        if (active) {
          setJuz(d.juz);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return useCallback(
    (n: number) => {
      const start = juzStart(juz, n);
      return start
        ? verseHref(start.surah, start.ayah)
        : ({ params: { tab: "juz" }, pathname: "/read" } as const);
    },
    [juz]
  );
}
