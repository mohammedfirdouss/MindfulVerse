import {
  RECITERS,
  recitalLine,
  recitationCredit,
  reciterById,
} from "@mindfulverse/core/recitation";
import { useEffect, useRef } from "react";

import type { Recitation } from "../lib/useRecitation";

const PX_RE = /px$/u;

/** The room the dock takes at the foot of the screen, tab bar included:
 *  its height plus the gap it sticks at. */
function dockRoom(el: HTMLElement): number {
  const gap = Number(getComputedStyle(el).bottom.replace(PX_RE, "")) || 0;
  return el.offsetHeight + gap;
}

/** At the foot of the screen wherever you are in the surah: "Listen", then
 *  the player while it recites, with whose recitation it is. `onRoom` hears
 *  how much of the screen's foot it covers, whenever that changes. */
export default function RecitationDock({
  recitation,
  onListen,
  onRoom,
}: {
  recitation: Recitation;
  onListen: () => void;
  onRoom?: (px: number) => void;
}) {
  const { state } = recitation;
  const active = "ayah" in state;
  const playing = state.status === "playing" || state.status === "loading";
  const note = "ayah" in state ? "" : recitalLine(state);
  const reciterChoice = (
    <label className="listen-reciter">
      <span className="listen-reciter-label">Reciter</span>
      <select
        value={recitation.reciter}
        onChange={(e) => {
          const next = reciterById(e.target.value);
          if (next) {
            recitation.choose(
              next.id,
              "ayah" in state ? state.ayah : null,
              state.status === "paused"
            );
          }
        }}
      >
        {RECITERS.map((r) => (
          <option key={r.id} value={r.id}>
            {r.short}
          </option>
        ))}
      </select>
    </label>
  );

  // When Listen and the player swap, the pressed button is gone: put focus
  // on the one that took its place. Never on the first render.
  const dockRef = useRef<HTMLDivElement>(null);
  const onRoomRef = useRef(onRoom);
  onRoomRef.current = onRoom;

  // Measured, not assumed: the bar wraps on narrow screens and at large text.
  useEffect(() => {
    const el = dockRef.current;
    if (!el) {
      return;
    }
    const root = document.documentElement;
    const measure = () => {
      const room = dockRoom(el);
      root.style.setProperty("--dock-room", `${room}px`);
      onRoomRef.current?.(room);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty("--dock-room");
    };
  }, []);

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
    <div ref={dockRef} className={`listen-dock${active ? " is-active" : ""}`}>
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
          <div className="listen-bar-foot">
            {reciterChoice}
            <p className="listen-credit">
              {recitationCredit(recitation.reciter)}
            </p>
          </div>
        </section>
      ) : (
        <div className="listen-idle">
          {reciterChoice}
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
