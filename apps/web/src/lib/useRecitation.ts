import {
  IDLE,
  RecitationError,
  ayahStartSeconds,
  getReciter,
  loadRecitation,
  recite,
  recitedAt,
  saveReciter,
} from "@mindfulverse/core/recitation";
import type {
  Recital,
  RecitalEvent,
  ReciterId,
  SurahRecitation,
} from "@mindfulverse/core/recitation";
import { useEffect, useReducer, useRef, useState } from "react";

import { fetchWithTimeout } from "../platform/fetchWithTimeout";
import { functionUrl } from "../platform/functionUrl";

interface Player {
  /** Plays the surah from `ayah`. */
  play: (ayah: number) => void;
  /** Switches reciter at `ayah` if one is under way, still paused if it
   *  was paused. */
  choose: (id: ReciterId, ayah: number | null, paused: boolean) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  dispose: () => void;
}

export type Recitation = Omit<Player, "dispose"> & {
  state: Recital;
  reciter: ReciterId;
};

/** Where the recitation function answers, or null in a build without Neon,
 *  which then offers no recitation. */
export const RECITATION_URL = functionUrl("recitation");

const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";

/** One surah's audio, streamed straight from Quran Foundation. The service
 *  worker leaves it and the timings alone, so neither is stored. */
function createPlayer(
  surah: number,
  base: string,
  wordCounts: () => readonly number[],
  dispatch: (event: RecitalEvent) => void
): Player {
  let reciter = getReciter();
  let audio: HTMLAudioElement | null = null;
  let listening = new AbortController();
  let timing: SurahRecitation | null = null;
  let frame = 0;
  // Each play() takes a number, so a slow load can't start a stale request.
  let request = 0;
  // Pausing while it loads must keep it from starting.
  let wanted = false;

  const release = () => {
    cancelAnimationFrame(frame);
    listening.abort();
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio = null;
    }
  };

  // A failed stream is let go, so "Listen" tries a fresh one.
  const unavailable = () => {
    release();
    dispatch({ type: navigator.onLine ? "failed" : "offline" });
  };

  const follow = () => {
    if (audio && timing) {
      dispatch({
        at: recitedAt(timing, audio.currentTime * 1000),
        type: "at",
      });
      frame = requestAnimationFrame(follow);
    }
  };

  const element = (t: SurahRecitation): HTMLAudioElement => {
    if (audio) {
      return audio;
    }
    const a = new Audio();
    a.preload = "auto";
    a.src = t.audio;
    listening = new AbortController();
    const { signal } = listening;
    a.addEventListener(
      "playing",
      () => {
        dispatch({ type: "playing" });
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(follow);
      },
      { signal }
    );
    a.addEventListener(
      "pause",
      () => {
        cancelAnimationFrame(frame);
        dispatch({ type: "paused" });
      },
      { signal }
    );
    a.addEventListener("ended", () => dispatch({ type: "stop" }), { signal });
    a.addEventListener("error", unavailable, { signal });
    a.addEventListener(
      "waiting",
      () => {
        if (!navigator.onLine) {
          a.pause();
          dispatch({ type: "offline" });
        }
      },
      { signal }
    );
    audio = a;
    return a;
  };

  const play = async (ayah: number, paused = false) => {
    if (!navigator.onLine) {
      dispatch({ type: "offline" });
      return;
    }
    request += 1;
    const mine = request;
    wanted = !paused;
    dispatch({ ayah, type: "start" });
    try {
      const t =
        timing ??
        (await loadRecitation(
          base,
          reciter,
          surah,
          wordCounts(),
          fetchWithTimeout
        ));
      if (mine !== request) {
        return;
      }
      timing = t;
      const a = element(t);
      a.currentTime = ayahStartSeconds(t, ayah);
      if (!wanted) {
        dispatch({ type: "paused" });
        return;
      }
      await a.play();
      // Already playing elsewhere in the surah: no new "playing" event.
      if (mine === request && !a.paused) {
        dispatch({ type: "playing" });
      }
    } catch (error) {
      if (mine !== request || isAbort(error)) {
        return;
      }
      if (error instanceof RecitationError) {
        dispatch({ type: error.problem });
      } else {
        unavailable();
      }
    }
  };

  return {
    choose: (id, ayah, paused) => {
      saveReciter(id);
      reciter = id;
      timing = null;
      request += 1;
      release();
      if (ayah === null) {
        dispatch({ type: "stop" });
      } else {
        void play(ayah, paused);
      }
    },
    dispose: () => {
      request += 1;
      release();
    },
    pause: () => {
      wanted = false;
      audio?.pause();
      dispatch({ type: "paused" });
    },
    play: (ayah) => void play(ayah),
    resume: () => {
      if (!navigator.onLine) {
        dispatch({ type: "offline" });
        return;
      }
      wanted = true;
      audio?.play().catch((error: unknown) => {
        if (!isAbort(error)) {
          unavailable();
        }
      });
    },
    stop: () => {
      request += 1;
      wanted = false;
      audio?.pause();
      dispatch({ type: "stop" });
    },
  };
}

/** `wordCounts[i]` is the number of words in ayah i + 1 as the page shows
 *  it, so each of them lights as it is recited. */
export function useRecitation(
  surah: number,
  base: string,
  wordCounts: readonly number[]
): Recitation {
  const [state, dispatch] = useReducer(recite, IDLE);
  const counts = useRef(wordCounts);
  counts.current = wordCounts;
  const [player] = useState(() =>
    createPlayer(surah, base, () => counts.current, dispatch)
  );
  const [reciter, setReciter] = useState(getReciter);
  // Leaving the surah stops it and lets go of the stream.
  useEffect(() => player.dispose, [player]);
  return {
    choose: (id, ayah, paused) => {
      setReciter(id);
      player.choose(id, ayah, paused);
    },
    pause: player.pause,
    play: player.play,
    reciter,
    resume: player.resume,
    state,
    stop: player.stop,
  };
}
