// The stored plan and today's date, re-read whenever the screen regains focus
// or a sync lands, plus where each juz or manzil begins (for "Read juz n").
import { loadDivisions } from "@mindfulverse/core/data";
import {
  getKhatm,
  isManzilPlan,
  manzilSurahs,
  today,
} from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import type { Division } from "@mindfulverse/core/types";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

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
  // The day can turn while the app sits in the background.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        refresh();
      }
    });
    return () => sub.remove();
  }, [refresh]);
  return { day, plan, refresh };
}

/** The juz list from divisions.json, empty until it loads or when not wanted. */
function useJuzList(wanted: boolean): Division[] {
  const [juz, setJuz] = useState<Division[]>([]);
  useEffect(() => {
    if (!wanted) {
      return;
    }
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
  }, [wanted]);
  return juz;
}

/** The first words of juz `n` as the bundled data has them, or null for a
 *  manzil or until the data loads. */
export function useJuzOpening(
  plan: KhatmPlan | null,
  n: number | null
): string | null {
  const wanted = plan !== null && !isManzilPlan(plan);
  const juz = useJuzList(wanted);
  return wanted ? (juz.find((j) => j.n === n)?.opening ?? null) : null;
}

/** A link for "Read juz n" or "Read manzil n": the reader at the part's first
 *  verse, or for a juz the Read tab's juz list until divisions load. */
export function usePartHref(plan: KhatmPlan | null) {
  const manzil = plan !== null && isManzilPlan(plan);
  const juz = useJuzList(!manzil);
  return useCallback(
    (n: number) => {
      if (manzil) {
        return verseHref(manzilSurahs(n)?.first ?? 1, 1);
      }
      const start = juzStart(juz, n);
      return start
        ? verseHref(start.surah, start.ayah)
        : ({ params: { tab: "juz" }, pathname: "/read" } as const);
    },
    [juz, manzil]
  );
}
