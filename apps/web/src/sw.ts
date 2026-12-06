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
      /^\/data\//u,
      /^\/assets\//u,
      /^\/fonts\//u,
      /^\/(?:robots\.txt|sitemap\.xml)$/u,
      /^\/\.well-known\//u,
    ],
  })
);

// /data is served from the cache at once (so it works offline) and refreshed
// in the background, so a changed file reaches people on their next visit.
// It used to be CacheFirst, which never checked again: renaming the cache was
// the only way to ship new data, it was missed, and returning devices kept
// the October check-in feelings and missed the word meanings. v3 drops what
// those devices hold.
registerRoute(
  ({ url }) => url.pathname.startsWith("/data/"),
  new StaleWhileRevalidate({
    cacheName: "quran-data-v3",
    plugins: [
      new ExpirationPlugin({
        maxAgeSeconds: 60 * 60 * 24 * 365,
        maxEntries: 500,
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
  event.waitUntil(
    self.clients
      .matchAll({ includeUncontrolled: true, type: "window" })
      .then(async (clients) => {
        const existing = clients.find((c) => "focus" in c);
        if (existing) {
          await existing.navigate(url);
          return existing.focus();
        }
        return self.clients.openWindow(url);
      })
  );
});
