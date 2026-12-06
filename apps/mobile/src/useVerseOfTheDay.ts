import { watchTodayVerseKey } from "@mindfulverse/core/dailyVerse";
import { useAccount } from "@mindfulverse/core/sync/auth";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";

/** Calls refresh whenever the app comes back to the front. */
const onAppActive = (refresh: () => void) => {
  const sub = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      refresh();
    }
  });
  return () => sub.remove();
};

/** Today's verse key, shared by Home and the check-in so the whole app agrees
 *  on one verse. Each person has their own, so it waits for the account
 *  rather than flip. Rechecked when the screen gains focus and when the app
 *  returns from the background, so an app left open past midnight moves on to
 *  the new day's verse. Null until known. */
export function useVerseOfTheDay(): string | null {
  const { user, loading } = useAccount();
  const accountId = user?.id ?? null;
  const [key, setKey] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (loading) {
        return;
      }
      return watchTodayVerseKey(accountId, setKey, onAppActive);
    }, [accountId, loading])
  );
  return key;
}
