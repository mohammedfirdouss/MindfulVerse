import {
  RECITERS,
  recitalLine,
  recitationCredit,
  reciterById,
} from "@mindfulverse/core/recitation";
import { useEffect, useLayoutEffect, useRef } from "react";

import type { Recitation } from "../lib/useRecitation";
import Cartouche from "./Cartouche";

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
      <span>Reciter</span>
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

  const mainRef = useRef<HTMLDivElement>(null);
  const mainText = active ? (playing ? "Pause" : "Resume") : "Listen";
  const mainLabel = active
    ? `${mainText} recitation`
    : "Listen to the recitation from the verse in view";
  // Cartouche takes no label of its own.
  useLayoutEffect(() => {
    mainRef.current
      ?.querySelector("button")
      ?.setAttribute("aria-label", mainLabel);
  }, [mainLabel]);

  // Stop goes away once pressed: focus moves to the main button. Never on
  // the first render.
  const shown = useRef(active);
  useEffect(() => {
    if (shown.current === active) {
      return;
    }
    shown.current = active;
    const at = document.activeElement;
    if (!at || at === document.body) {
      mainRef.current?.querySelector("button")?.focus();
    }
  }, [active]);

  function pressMain() {
    if (!active) {
      onListen();
    } else if (playing) {
      recitation.pause();
    } else {
      recitation.resume();
    }
  }

  return (
    <div ref={dockRef} className="listen-dock">
      {/* Always there, so screen readers hear a message when it comes. */}
      <p className="listen-note" role="status">
        {note}
      </p>
      <section aria-label="Recitation">
        <div className="listen-row">
          {active ? (
            <p className="listen-line">{recitalLine(state)}</p>
          ) : (
            reciterChoice
          )}
          {active && (
            <button
              type="button"
              className="read-word"
              aria-label="Stop recitation"
              onClick={() => recitation.stop()}
            >
              Stop
            </button>
          )}
          <div ref={mainRef}>
            <Cartouche onClick={pressMain}>{mainText}</Cartouche>
          </div>
        </div>
        {active && (
          <div className="listen-foot">
            {reciterChoice}
            <p className="listen-credit">
              {recitationCredit(recitation.reciter)}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
