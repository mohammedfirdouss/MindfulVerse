// Port of apps/web/src/lib/useRecitation.ts with expo-audio. The audio
// streams from Quran Foundation and is never downloaded or kept.
import { loadRecitation } from "@mindfulverse/core/data";
import {
  IDLE,
  ayahStartSeconds,
  recite,
  recitationAudioUrl,
  recitedAt,
} from "@mindfulverse/core/recitation";
import type { Recital, SurahRecitation } from "@mindfulverse/core/recitation";
import { useAudioPlayer } from "expo-audio";
import { useEffect, useMemo, useReducer, useRef } from "react";

import { nativeSyncTriggers } from "../../platform/syncTriggers";

// A stop this long while it should be playing is the system pausing it,
// such as for a call, not a moment of loading.
const SYSTEM_PAUSE_MS = 1500;
// Often enough to light each word as it is recited.
const UPDATE_MS = 100;

export interface Recitation {
  state: Recital;
  play: (ayah: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

export function useRecitation(surah: number): Recitation {
  const [state, dispatch] = useReducer(recite, IDLE);
  const player = useAudioPlayer(null, { updateInterval: UPDATE_MS });
  const timing = useRef<SurahRecitation | null>(null);
  const loaded = useRef(false);
  const request = useRef(0);
  // Pausing while it loads must keep it from starting.
  const wanted = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Status updates go straight to the reducer, which keeps the same state
  // until the verse or word changes, so the screen re-renders only then.
  useEffect(() => {
    let held: ReturnType<typeof setTimeout> | undefined;
    const sub = player.addListener("playbackStatusUpdate", (status) => {
      if (!("ayah" in stateRef.current)) {
        return;
      }
      clearTimeout(held);
      if (status.error) {
        // Load the stream afresh next time, so "Listen" can retry.
        player.pause();
        loaded.current = false;
        dispatch({
          type: nativeSyncTriggers.isOnline() ? "failed" : "offline",
        });
      } else if (status.didJustFinish) {
        dispatch({ type: "stop" });
      } else if (status.playing) {
        dispatch({ type: "playing" });
        if (timing.current) {
          dispatch({
            at: recitedAt(timing.current, status.currentTime * 1000),
            type: "at",
          });
        }
      } else if (stateRef.current.status === "playing" && !status.isBuffering) {
        held = setTimeout(() => dispatch({ type: "paused" }), SYSTEM_PAUSE_MS);
      }
    });
    return () => {
      clearTimeout(held);
      sub.remove();
    };
  }, [player]);

  // Stable, so memoised verse rows keep their onListen.
  const actions = useMemo(() => {
    const play = async (ayah: number) => {
      if (!nativeSyncTriggers.isOnline()) {
        dispatch({ type: "offline" });
        return;
      }
      request.current += 1;
      const mine = request.current;
      wanted.current = true;
      dispatch({ ayah, type: "start" });
      try {
        timing.current ??= await loadRecitation(surah);
        if (mine !== request.current) {
          return;
        }
        if (!loaded.current) {
          player.replace(recitationAudioUrl(surah));
          loaded.current = true;
        }
        await player.seekTo(ayahStartSeconds(timing.current, ayah));
        if (mine === request.current && wanted.current) {
          player.play();
        }
      } catch {
        if (mine === request.current) {
          loaded.current = false;
          dispatch({ type: "failed" });
        }
      }
    };
    return {
      pause: () => {
        wanted.current = false;
        player.pause();
        dispatch({ type: "paused" });
      },
      play: (ayah: number) => void play(ayah),
      resume: () => {
        if (!nativeSyncTriggers.isOnline()) {
          dispatch({ type: "offline" });
          return;
        }
        wanted.current = true;
        player.play();
      },
      stop: () => {
        request.current += 1;
        wanted.current = false;
        player.pause();
        dispatch({ type: "stop" });
      },
    };
  }, [player, surah]);

  return { ...actions, state };
}
