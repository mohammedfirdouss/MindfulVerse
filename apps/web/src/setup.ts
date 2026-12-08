// Installs the web implementations of the shared core's platform seams.
// Imported first in main.tsx as a side-effect import: ES imports are hoisted,
// so a plain statement in main.tsx would run after its sibling imports.
import { configureAnalytics } from "@mindfulverse/core/analytics";
import { configureData } from "@mindfulverse/core/data";
import { configureBackend } from "@mindfulverse/core/sync/backend";
import { configureSyncTriggers } from "@mindfulverse/core/sync/engine";

import { fetchJson } from "./platform/data";
import { neonBackend } from "./platform/neon";
import { webSyncTriggers } from "./platform/syncTriggers";

configureBackend(neonBackend);
configureData(fetchJson);
configureAnalytics({
  onTrack: import.meta.env.DEV ? (e) => console.debug("[track]", e) : undefined,
});
configureSyncTriggers(webSyncTriggers);
