import { RECITATION_CREDIT, recitalLine } from "@mindfulverse/core/recitation";
import { useEffect, useRef } from "react";

import type { Recitation } from "../lib/useRecitation";

/** Focus a control that has just taken the place of the one pressed, so
 *  keyboard and screen reader users stay where they were. */
function useTakeFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const at = document.activeElement;
    if (!at || at === document.body) {
      ref.current?.focus();
    }
  }, []);
  return ref;
}

function ListenButton({
  recitation,
  onListen,
}: {
  recitation: Recitation;
  onListen: () => void;
}) {
  const ref = useTakeFocus<HTMLButtonElement>();
  const { status } = recitation.state;
  const note =
    status === "offline" || status === "failed"
      ? recitalLine(recitation.state)
      : "";
  return (
    <div className="listen-idle">
      <p className="listen-note" role="status">
        {note}
      </p>
      <button
        ref={ref}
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
  );
}

function Player({ recitation }: { recitation: Recitation }) {
  const ref = useTakeFocus<HTMLButtonElement>();
  const { status } = recitation.state;
  const playing = status === "playing" || status === "loading";
  return (
    <section className="listen-bar" aria-label="Recitation">
      <div className="listen-bar-row">
        <p className="listen-bar-line">{recitalLine(recitation.state)}</p>
        <button
          ref={ref}
          type="button"
          className="btn listen-bar-btn"
          aria-label={playing ? "Pause recitation" : "Resume recitation"}
          onClick={() => (playing ? recitation.pause() : recitation.resume())}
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
  );
}

/** At the foot of the screen wherever you are in the surah: "Listen", then
 *  the player while it recites, with whose recitation it is. */
export default function RecitationDock({
  recitation,
  onListen,
}: {
  recitation: Recitation;
  onListen: () => void;
}) {
  return (
    <div className="listen-dock">
      {"ayah" in recitation.state ? (
        <Player recitation={recitation} />
      ) : (
        <ListenButton recitation={recitation} onListen={onListen} />
      )}
    </div>
  );
}
