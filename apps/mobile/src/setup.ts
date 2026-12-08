// Installs the native implementations of the shared core's platform seams.
// Imported as the FIRST line of app/_layout.tsx, as a side-effect import (F4).
// Order inside this file matters too: imports evaluate top to bottom.
import "./platform/shims"; // localStorage (MMKV) + crypto.randomUUID: before any core module
import "react-native-url-polyfill/auto"; // the database client uses URL + searchParams.append
import { pingActiveDay } from "@mindfulverse/core/activeDays";
import { configureAnalytics } from "@mindfulverse/core/analytics";
import { wireCircleReflections } from "@mindfulverse/core/circles";
import { configureData } from "@mindfulverse/core/data";
import { allowFeelingSharing } from "@mindfulverse/core/feelingCloud";
import { configureBackend } from "@mindfulverse/core/sync/backend";
import { configureSyncTriggers } from "@mindfulverse/core/sync/engine";
import { AppState, Platform } from "react-native";

import { readBundledJson } from "./platform/data";
import { neonBackend } from "./platform/neon";
import { nativeSyncTriggers } from "./platform/syncTriggers";

configureBackend(neonBackend);
wireCircleReflections();
configureData(readBundledJson);
// Development builds are us, not testers: only release builds count toward
// the launch test.
if (!__DEV__ && (Platform.OS === "ios" || Platform.OS === "android")) {
  // The same rule keeps development builds out of the feelings cloud.
  allowFeelingSharing(true);
  const platform = Platform.OS;
  pingActiveDay(platform);
  // A backgrounded app resumes on a new day without relaunching; count that too.
  AppState.addEventListener("change", (state) => {
    if (state === "active") {
      pingActiveDay(platform);
    }
  });
}
configureAnalytics({
  onTrack: __DEV__ ? (e) => console.debug("[track]", e) : undefined,
});
configureSyncTriggers(nativeSyncTriggers);
