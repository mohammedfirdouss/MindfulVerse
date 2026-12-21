import { watchTodayVerseKey } from "@mindfulverse/core/dailyVerse";
import { useAccount } from "@mindfulverse/core/sync/auth";
import { useEffect, useState } from "react";

/** Calls refresh whenever the tab comes back into view. */
const onTabVisible = (refresh: () => void) => {
  const onVisible = () => {
    if (document.visibilityState === "visible") {
      refresh();
    }
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => document.removeEventListener("visibilitychange", onVisible);
};

/** Today's verse key, shared by Home and the check-in so the whole app agrees
 *  on one verse. Each person has their own, so it waits for the account
 *  rather than flip. A tab left open past midnight moves on to the new day's
 *  verse when it comes back into view. Null until known. */
export function useVerseOfTheDay(): string | null {
  const { user, loading } = useAccount();
  const accountId = user?.id ?? null;
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    if (loading) {
      return;
    }
    return watchTodayVerseKey(accountId, setKey, onTabVisible);
  }, [accountId, loading]);
  return key;
}
