import { RECITATION_CREDIT, recitalLine } from "@mindfulverse/core/recitation";
import { useEffect, useRef } from "react";

import type { Recitation } from "../lib/useRecitation";

/** At the foot of the screen wherever you are in the surah: "Listen", then
 *  the player while it recites, with whose recitation it is. */
export default function RecitationDock({
  recitation,
  onListen,
}: {
  recitation: Recitation;
  onListen: () => void;
}) {
  const { state } = recitation;
  const active = "ayah" in state;
  const playing = state.status === "playing" || state.status === "loading";
  const note =
    state.status === "offline" || state.status === "failed"
      ? recitalLine(state)
      : "";

  // When Listen and the player swap, the pressed button is gone: put focus
  // on the one that took its place. Never on the first render.
  const listenRef = useRef<HTMLButtonElement>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  const shown = useRef(active);
  useEffect(() => {
    if (shown.current === active) {
      return;
    }
    shown.current = active;
    const at = document.activeElement;
    if (!at || at === document.body) {
      (active ? pauseRef : listenRef).current?.focus();
    }
  }, [active]);

  return (
    <div className="listen-dock">
      {/* Always there, so screen readers hear a message when it comes. */}
      <p className="listen-note" role="status">
        {note}
      </p>
      {active ? (
        <section className="listen-bar" aria-label="Recitation">
          <div className="listen-bar-row">
            <p className="listen-bar-line">{recitalLine(state)}</p>
            <button
              ref={pauseRef}
              type="button"
              className="btn listen-bar-btn"
              aria-label={playing ? "Pause recitation" : "Resume recitation"}
              onClick={() =>
                playing ? recitation.pause() : recitation.resume()
              }
            >
              {playing ? "Pause" : "Resume"}
            </button>
            <button
              type="button"
              className="btn secondary listen-bar-btn"
              aria-label="Stop recitation"
              onClick={() => recitation.stop()}
            >
              Stop
            </button>
          </div>
          <p className="listen-credit">{RECITATION_CREDIT}</p>
        </section>
      ) : (
        <div className="listen-idle">
          <button
            ref={listenRef}
            type="button"
            className="btn listen-btn"
            aria-label="Listen to the recitation from the verse in view"
            onClick={onListen}
          >
            <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M3 1.5v11L12.5 7Z" fill="currentColor" />
            </svg>
            Listen
          </button>
        </div>
      )}
    </div>
  );
}
