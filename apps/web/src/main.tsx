import "./setup"; // must stay first: wires the core to web platform APIs
import {
  isCountedWebVisit,
  pingActiveDay,
} from "@mindfulverse/core/activeDays";
import { trackAppOpen } from "@mindfulverse/core/analytics";
import { wireCircleReflections } from "@mindfulverse/core/circles";
import { allowFeelingSharing } from "@mindfulverse/core/feelingCloud";
import { recordVisit } from "@mindfulverse/core/progress";
import { AccountProvider } from "@mindfulverse/core/sync/auth";
import { initSync } from "@mindfulverse/core/sync/engine";
import { inject } from "@vercel/analytics";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import { hideAddressDetails } from "./lib/countedAddress";
import { moveToNewAddress } from "./lib/move";
import { applyTheme, getTheme } from "./lib/theme";

import "./index.css";

const IDLE_FALLBACK_MS = 2000;

/** After the page has loaded and the browser has nothing else to do. */
function whenIdle(run: () => void): void {
  const schedule = () => {
    if ("requestIdleCallback" in window) {
      requestIdleCallback(run, { timeout: IDLE_FALLBACK_MS });
    } else {
      setTimeout(run, IDLE_FALLBACK_MS);
    }
  };
  if (document.readyState === "complete") {
    schedule();
  } else {
    window.addEventListener("load", schedule, { once: true });
  }
}

/** Everything that starts the app. Runs only when the page is staying. */
function boot() {
  // A fresh deploy activates its service worker seconds after the (stale,
  // precached) page renders — reload once when it takes control so a single
  // refresh shows the latest build instead of two. The guard skips the very
  // first SW install, where controllerchange also fires but nothing is stale.
  if ("serviceWorker" in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController) {
        window.location.reload();
      }
    });
  }

  applyTheme(getTheme()); // index.html sets data-theme; this also syncs the status-bar colour
  trackAppOpen();
  // Only the live site, opened by a person, counts toward the launch test.
  const countVisit = isCountedWebVisit(
    window.location.hostname,
    navigator.webdriver === true
  );
  if (countVisit) {
    // Sending it loads the account code, so it waits until the page is drawn.
    whenIdle(() => pingActiveDay("web"));
  }
  // The same rule keeps test and preview browsers out of the feelings cloud.
  allowFeelingSharing(countVisit);
  recordVisit();
  // An installed PWA can sit suspended for days and resume without reloading —
  // count each return to the foreground as a visit (recordVisit is idempotent).
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      recordVisit();
      if (countVisit) {
        pingActiveDay("web");
      }
    }
  });
  // Vercel visit analytics: anonymous page views, no cookies
  inject({ beforeSend: hideAddressDetails });
  initSync();
  wireCircleReflections();

  const rootElement = document.querySelector("#root");
  if (!rootElement) {
    throw new Error("Missing #root element");
  }

  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <AccountProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </AccountProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );

  // Dismiss the inline splash as soon as the app has painted. It used to stay
  // for at least 1.4 s, which held back the page and ate the first taps.
  requestAnimationFrame(() => {
    const splash = document.querySelector("#splash");
    if (!splash) {
      return;
    }
    splash.classList.add("done");
    setTimeout(() => splash.remove(), 450);
  });
}

// The old address carries everything saved to mindfulverse.app first, and
// the new address unpacks what arrived before anything reads storage
// (lib/move.ts). Either way the page reloads, so the app starts only when
// there is nothing to move.
// If a browser refuses the navigation without saying so, start anyway
// rather than leave the splash screen up.
const LEAVE_TIMEOUT_MS = 4000;
void moveToNewAddress().then((leaving) => {
  if (!leaving) {
    boot();
    return;
  }
  setTimeout(boot, LEAVE_TIMEOUT_MS);
});
