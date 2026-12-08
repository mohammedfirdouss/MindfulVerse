// Remove this component, and its line in AppShell, once accounts work again.
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";

const DISMISS_KEY = "mindfulverse.outageDismissed.2026-12";
const ACCOUNT_PATHS = new Set(["/account", "/circles"]);
const OTHER_PATHS = new Set(["/", "/journal"]);

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/** Says that accounts are down. It can be dismissed, except on the pages that
 *  don't work without them. */
export default function OutageNotice() {
  const location = useLocation();
  // "/account/" opens the same page as "/account".
  const pathname = location.pathname.replace(/\/$/u, "") || "/";
  const [dismissed, setDismissed] = useState(readDismissed);
  const needsAccount = ACCOUNT_PATHS.has(pathname);

  if (!needsAccount && (dismissed || !OTHER_PATHS.has(pathname))) {
    return null;
  }

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* storage unavailable: dismissed for this visit only */
    }
  }

  return (
    <section className="notice-wash outage" aria-label="Accounts are down">
      <p>
        <strong>We’re moving accounts to a new host.</strong> Sign-in, sync,
        circles and reminders are off for now. Reading and your journal still
        work.
      </p>
      <p>
        New writing is saved only on this device, so please don’t clear your
        browser data.
        {pathname !== "/journal" && (
          <>
            {" "}
            You can <Link to="/journal">download your journal</Link> to keep a
            copy.
          </>
        )}
      </p>
      {!needsAccount && (
        <button type="button" className="btn secondary" onClick={dismiss}>
          Got it
        </button>
      )}
    </section>
  );
}
