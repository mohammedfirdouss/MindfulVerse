// Port of apps/web/src/lib/useRecitation.ts with expo-audio. The audio
// streams from Quran Foundation and is never downloaded or kept.
import {
  IDLE,
  RecitationError,
  ayahStartSeconds,
  getReciter,
  loadRecitation,
  recite,
  recitedAt,
  reciterById,
  saveReciter,
} from "@mindfulverse/core/recitation";
import type {
  Recital,
  ReciterId,
  SurahRecitation,
} from "@mindfulverse/core/recitation";
import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { useNavigation } from "expo-router";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import { NEON_BRANCH_ID, NEON_FUNCTION_HOST_SUFFIX } from "../../env";
import { fetchWithTimeout } from "../../fetchWithTimeout";
import { nativeSyncTriggers } from "../../platform/syncTriggers";

/** Where the recitation function answers, or null in a build without Neon,
 *  which then offers no recitation. */
export const RECITATION_URL =
  NEON_BRANCH_ID && NEON_FUNCTION_HOST_SUFFIX
    ? `https://${NEON_BRANCH_ID}-recitation${NEON_FUNCTION_HOST_SUFFIX}`
    : null;

// A stop this long while it should be playing is the system pausing it,
// such as for a call, not a moment of loading.
const SYSTEM_PAUSE_MS = 1500;
// Often enough to light each word as it is recited.
const UPDATE_MS = 100;
// Keeps reciting with the screen locked. A call pauses it until the call
// ends; another app playing pauses it.
const AUDIO_MODE = {
  interruptionMode: "doNotMixPersistent",
  playsInSilentMode: true,
  shouldPlayInBackground: true,
} as const;

export interface Recitation {
  state: Recital;
  reciter: ReciterId;
  /** Switches reciter at `ayah` if one is under way, still paused if it
   *  was paused. */
  choose: (id: ReciterId, ayah: number | null, paused: boolean) => void;
  play: (ayah: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

/** `title` names the surah on the lock screen and in the notification.
 *  `wordCounts[i]` is the number of words in ayah i + 1 as the reader
 *  shows it, so each of them lights as it is recited. */
export function useRecitation(
  surah: number,
  base: string,
  title: string,
  wordCounts: readonly number[]
): Recitation {
  const [state, dispatch] = useReducer(recite, IDLE);
  const counts = useRef(wordCounts);
  counts.current = wordCounts;
  const [reciter, setReciter] = useState(getReciter);
  const reciterRef = useRef(reciter);
  const player = useAudioPlayer(null, { updateInterval: UPDATE_MS });
  const timing = useRef<SurahRecitation | null>(null);
  const loaded = useRef(false);
  const request = useRef(0);
  // Pausing while it loads must keep it from starting.
  const wanted = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const titleRef = useRef(title);
  titleRef.current = title;
  // The reciter the lock screen names, or null while it shows nothing.
  const onLockScreen = useRef<ReciterId | null>(null);
  const reciting = "ayah" in state;

  useEffect(() => {
    setAudioModeAsync(AUDIO_MODE).catch(() => {
      // It still plays while the app is open.
    });
  }, []);

  // Ending the recitation takes down the notification and its service.
  useEffect(() => {
    if (!reciting && onLockScreen.current) {
      onLockScreen.current = null;
      player.clearLockScreenControls();
    }
  }, [reciting, player]);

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
    const play = async (ayah: number, paused = false) => {
      if (!nativeSyncTriggers.isOnline()) {
        dispatch({ type: "offline" });
        return;
      }
      request.current += 1;
      const mine = request.current;
      wanted.current = !paused;
      dispatch({ ayah, type: "start" });
      try {
        const t =
          timing.current ??
          (await loadRecitation(
            base,
            reciterRef.current,
            surah,
            counts.current,
            fetchWithTimeout
          ));
        if (mine !== request.current) {
          return;
        }
        timing.current = t;
        if (!loaded.current) {
          player.replace(t.audio);
          loaded.current = true;
        }
        await player.seekTo(ayahStartSeconds(t, ayah));
        if (mine === request.current) {
          if (onLockScreen.current !== reciterRef.current) {
            onLockScreen.current = reciterRef.current;
            player.setActiveForLockScreen(true, {
              artist: reciterById(reciterRef.current)?.short,
              title: titleRef.current,
            });
          }
          if (wanted.current) {
            player.play();
          } else {
            dispatch({ type: "paused" });
          }
        }
      } catch (error) {
        if (mine === request.current) {
          loaded.current = false;
          dispatch({
            type: error instanceof RecitationError ? error.problem : "failed",
          });
        }
      }
    };
    return {
      choose: (id: ReciterId, ayah: number | null, paused: boolean) => {
        saveReciter(id);
        setReciter(id);
        reciterRef.current = id;
        timing.current = null;
        loaded.current = false;
        request.current += 1;
        player.pause();
        if (ayah === null) {
          dispatch({ type: "stop" });
        } else {
          void play(ayah, paused);
        }
      },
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
  }, [player, surah, base]);

  // The reader stays open under the next screen, where nothing could stop it.
  // Locking the phone doesn't leave the screen, so it keeps reciting then.
  const navigation = useNavigation();
  useEffect(
    () => navigation.addListener("blur", actions.stop),
    [navigation, actions]
  );

  return { ...actions, reciter, state };
}
