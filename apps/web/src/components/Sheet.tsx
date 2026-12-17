import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

/** Bottom sheet: focus moves in and back out, Escape and the phone's back
 *  gesture close it, and the page behind stops scrolling while it's open. */
export default function Sheet({
  label,
  title,
  onClose,
  children,
}: {
  label: string;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // The latest onClose, so the listeners below subscribe once and never call
  // a stale callback when the parent passes a new function each render.
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  // Move focus into the dialog, and hand it back to the opener on close.
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => prevFocus?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key === "Tab" && sheetRef.current) {
        const focusable = [
          ...sheetRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          ),
        ];
        if (focusable.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first || !last) {
          return;
        }

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !sheetRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !sheetRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  // The phone's back button/gesture must close the sheet, not leave the page.
  useEffect(() => {
    const onPop = () => {
      // StrictMode's dev double-mount pushes a second sheet entry; the stray
      // back() from the first cleanup lands on it — that is not a real "back".
      if (!window.history.state?.mvSheet) {
        onCloseRef.current();
      }
    };
    // The page's own state stays on the entry, so the router still knows it.
    window.history.pushState({ ...window.history.state, mvSheet: true }, "");
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Closed via ✕/backdrop/Escape: remove the extra history entry we added.
      // Deferred to a microtask: calling history.back() synchronously here
      // can race with a synchronous remount's pushState (exactly what
      // StrictMode's dev double-invoke does), which makes the browser
      // overshoot past the entry the remount just pushed. Deferring lets
      // that pushState land first, so back() only ever takes one clean step.
      queueMicrotask(() => {
        if (window.history.state?.mvSheet) {
          window.history.back();
        }
      });
    };
  }, []);

  return (
    <>
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- pointer-only backdrop; Escape and the close button cover the keyboard */}
      <div className="sheet-backdrop" onClick={onClose} />
      <aside
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className="sheet-grip" />
        {/* Compact fixed header — label + close only, so the ✕ is always
            visible and tappable; long content scrolls in the body. */}
        <div className="sheet-head" style={{ alignItems: "center" }}>
          <p className="eyebrow" style={{ margin: 0 }}>
            {title}
          </p>
          <button
            type="button"
            ref={closeRef}
            className="sheet-close"
            onClick={onClose}
            aria-label={`Close ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
          >
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </aside>
    </>
  );
}
