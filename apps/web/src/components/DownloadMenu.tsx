import { useEffect, useRef, useState } from "react";

import { preparePdf } from "../lib/makePdf";

export type DownloadKind = "pdf" | "txt";

/** One quiet "Download" button that offers a PDF or plain text. */
export default function DownloadMenu({
  busy,
  onPick,
}: {
  busy: boolean;
  onPick: (kind: DownloadKind) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onOutside = (e: Event) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [open]);

  function pick(kind: DownloadKind) {
    buttonRef.current?.focus();
    setOpen(false);
    onPick(kind);
  }

  return (
    <div className="download-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="link-btn"
        aria-expanded={open}
        aria-disabled={busy}
        onClick={() => {
          if (!busy) {
            if (!open) {
              preparePdf();
            }
            setOpen(!open);
          }
        }}
      >
        {busy ? "Preparing…" : "Download"}
      </button>
      {open && (
        <div className="download-options">
          <button type="button" onClick={() => pick("pdf")}>
            PDF
          </button>
          <button type="button" onClick={() => pick("txt")}>
            Plain text
          </button>
        </div>
      )}
    </div>
  );
}
