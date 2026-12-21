import { ExpirationPlugin } from "workbox-expiration";
/// <reference lib="webworker" />
// Custom service worker (injectManifest). Precache + /data caching preserve
// the exact behavior of the previous generateSW config; push handlers are new.
import {
  precacheAndRoute,
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
} from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";
import { StaleWhileRevalidate } from "workbox-strategies";

import { openNotificationUrl } from "./lib/notificationClick";

declare let self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
self.skipWaiting();

// SPA fallback: any navigation (deep link, reload of /read/2 or /checkin) is
// answered from the precached index.html, so routing works offline. This is
// what generateSW's `navigateFallback` gave us before the injectManifest move.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL("index.html"), {
    // Real files, not app routes — let the network/runtime caches serve them.
    denylist: [
      /^\/share\/./u,
      /^\/data\//u,
      /^\/assets\//u,
      /^\/fonts\//u,
      /^\/(?:robots\.txt|sitemap\.xml)$/u,
      /^\/\.well-known\//u,
    ],
  })
);

// Recitation audio and timings come from other hosts, which match no route
// here, so they are never stored, as Quran Foundation's terms ask.

// /data is served from the cache at once (so it works offline) and refreshed
// in the background, so a changed file reaches people on their next visit.
// It used to be CacheFirst, which never checked again: renaming the cache was
// the only way to ship new data, it was missed, and returning devices kept
// the October check-in feelings and missed the word meanings. v3 drops what
// those devices hold. public/data holds six files per surah plus the
// indexes (about 25 MB, 694 files), so the limit leaves room for every one of
// them and for growth; at 500 a wide reader had older surahs evicted and lost them
// offline.
registerRoute(
  ({ url }) =>
    url.origin === self.location.origin && url.pathname.startsWith("/data/"),
  new StaleWhileRevalidate({
    cacheName: "quran-data-v3",
    // index.html preloads a surah's files, and a preload sends an Origin
    // header that a plain fetch() doesn't. A host that answers with
    // "Vary: Origin" would then hide the stored copy from the other request.
    matchOptions: { ignoreVary: true },
    plugins: [
      new ExpirationPlugin({
        maxAgeSeconds: 60 * 60 * 24 * 365,
        maxEntries: 1000,
      }),
    ],
  })
);

// Take control of open pages at once and drop the old /data caches.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.delete("quran-data"),
      caches.delete("quran-data-v2"),
    ])
  );
});

self.addEventListener("push", (event) => {
  let payload: { title?: string; body?: string; url?: string } = {};
  try {
    payload = event.data?.json() ?? {};
  } catch {
    /* non-JSON push. Show default */
  }
  event.waitUntil(
    self.registration.showNotification(payload.title ?? "MindfulVerse", {
      // `||` not `??`: an empty body (verse text lookup missed) must still
      // fall back to copy, otherwise the notification shows a blank line.
      body: payload.body || "Today's verse is waiting for you.",
      icon: "/mark-v2-192.png",
      badge: "/mark-v2-192.png",
      data: { url: payload.url ?? "/checkin" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url: string = event.notification.data?.url ?? "/checkin";
  event.waitUntil(openNotificationUrl(self.clients, url));
});
