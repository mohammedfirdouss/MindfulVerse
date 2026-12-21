import { useEffect, useRef, useState } from "react";

import Cartouche from "./Cartouche";

const COPIED_MS = 2000;

interface CopyButtonProps {
  className?: string;
  /** The pointed shape of a page's main buttons. */
  pointed?: boolean;
  /** What a screen reader hears, when "Copy" alone isn't enough. */
  label: string;
  text: string;
  children?: string;
}

export default function CopyButton({
  className = "",
  pointed = false,
  label,
  text,
  children = "Copy",
}: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      timer.current = window.setTimeout(() => setState("idle"), COPIED_MS);
    } catch {
      setState("failed");
    }
  };

  const words = state === "copied" ? "Copied" : children;
  return (
    <>
      {pointed ? (
        <Cartouche second label={label} onClick={copy}>
          {words}
        </Cartouche>
      ) : (
        <button
          type="button"
          className={`btn ${className}`}
          aria-label={label}
          onClick={copy}
        >
          {words}
        </button>
      )}
      <output className="sr-only">
        {state === "copied" ? "Copied to clipboard" : ""}
      </output>
      {state === "failed" && (
        <p role="alert">Couldn’t copy. Select the text and copy it.</p>
      )}
    </>
  );
}
