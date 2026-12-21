import { getEntries, JOURNAL_SAVED_EVENT } from "@mindfulverse/core/journal";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import { isIos } from "../lib/isIos";

// A quiet, dismissible nudge to install the PWA. An icon on the home screen is
// the strongest return-visit mechanic a backend-less app has.
// It is earned, not demanded: it only appears once the user has saved a
// reflection, so the ask comes after the app has given them something. After a
// first save it waits for the next page, never covering the save itself.
// - Chromium/Android: captures `beforeinstallprompt` and offers a real install.
// - iOS Safari: shows the "Share → Add to Home Screen" tip instead.

const DISMISS_KEY = "mindfulverse.installDismissed.v1";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [earned, setEarned] = useState(() => getEntries().length > 0);
  const [dismissed, setDismissed] = useState(readDismissed);
  const { pathname } = useLocation();
  const [savedOn, setSavedOn] = useState<string | null>(null);

  // Chromium fires this once, early — hold on to it until the prompt is earned.
  useEffect(() => {
    if (dismissed || isStandalone() || isIos()) {
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, [dismissed]);

  useEffect(() => {
    if (earned || dismissed || savedOn !== null) {
      return;
    }
    const onSaved = () => setSavedOn(window.location.pathname);
    window.addEventListener(JOURNAL_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(JOURNAL_SAVED_EVENT, onSaved);
  }, [earned, dismissed, savedOn]);

  useEffect(() => {
    if (savedOn !== null && pathname !== savedOn) {
      setEarned(true);
    }
  }, [savedOn, pathname]);

  const showIosTip = isIos() && !isStandalone();

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* storage unavailable: dismissed for this visit only */
    }
  }

  async function install() {
    if (!installEvent) {
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") {
      setInstallEvent(null);
    }
    dismiss();
  }

  const visible = !dismissed && earned && (installEvent !== null || showIosTip);

  // While the banner floats over the page, give the page room to scroll its
  // last lines (e.g. a Save button) clear of it.
  useEffect(() => {
    if (!visible) {
      return;
    }
    document.body.classList.add("has-install-banner");
    return () => document.body.classList.remove("has-install-banner");
  }, [visible]);

  if (!visible) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Install MindfulVerse"
      style={{
        position: "fixed",
        left: 12,
        right: 12,
        // Clear of the tab bar, which grows by the home-indicator inset.
        bottom: "calc(72px + env(safe-area-inset-bottom))",
        zIndex: 30,
        maxWidth: 560,
        margin: "0 auto",
        background: "var(--indigo-deep)",
        color: "var(--cotton-raised)",
        borderRadius: "var(--radius)",
        padding: "14px 16px",
        display: "flex",
        alignItems: "center",
        gap: 14,
      }}
    >
      <div style={{ flex: 1, fontSize: ".95rem", lineHeight: 1.45 }}>
        {installEvent ? (
          <>
            Come back to this tomorrow. Keep MindfulVerse on your home screen.
            It works offline.
          </>
        ) : (
          <>
            Come back to this tomorrow. Tap <strong>Share</strong>, then{" "}
            <strong>Add to Home Screen</strong>. It works offline.
          </>
        )}
      </div>
      {installEvent && (
        <button
          type="button"
          onClick={() => void install()}
          style={{
            background: "var(--cotton-raised)",
            border: "none",
            borderRadius: 3,
            color: "var(--indigo-deep)",
            cursor: "pointer",
            flex: "none",
            font: "inherit",
            fontWeight: 600,
            minHeight: 44,
            padding: "9px 14px",
          }}
        >
          Install
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        style={{
          background: "none",
          border: "none",
          color: "var(--cotton-raised)",
          cursor: "pointer",
          flex: "none",
          fontSize: "1.2rem",
          minHeight: 44,
          minWidth: 44,
          opacity: 0.7,
          padding: 4,
        }}
      >
        ✕
      </button>
    </div>
  );
}
