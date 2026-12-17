import { useEffect, useRef, useState } from "react";

const COPIED_MS = 2000;

interface CopyButtonProps {
  className?: string;
  /** What a screen reader hears, when "Copy" alone isn't enough. */
  label: string;
  text: string;
  children?: string;
}

export default function CopyButton({
  className = "",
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

  return (
    <>
      <button
        type="button"
        className={`btn ${className}`}
        aria-label={label}
        onClick={copy}
      >
        {state === "copied" ? "Copied" : children}
      </button>
      <output className="sr-only">
        {state === "copied" ? "Copied to clipboard" : ""}
      </output>
      {state === "failed" && (
        <p role="alert">Couldn’t copy. Select the text and copy it.</p>
      )}
    </>
  );
}
