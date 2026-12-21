/** Runs load and hands its result to onResult. If load fails, it waits for
 *  onBack to fire (the connection returning, or the tab coming back into
 *  view) and tries again, for as long as it keeps failing. onBack subscribes
 *  a callback and returns its unsubscribe. Returns a function that cancels:
 *  no result is delivered and no retry happens after it is called. */
export function retryWhenBack<T>(
  load: () => Promise<T>,
  onResult: (value: T) => void,
  onBack: (retry: () => void) => () => void
): () => void {
  let alive = true;
  let unsubscribe: (() => void) | null = null;
  const stopWaiting = () => {
    unsubscribe?.();
    unsubscribe = null;
  };
  const attempt = async () => {
    stopWaiting();
    try {
      const value = await load();
      if (alive) {
        onResult(value);
      }
    } catch {
      if (alive && !unsubscribe) {
        unsubscribe = onBack(() => {
          void attempt();
        });
      }
    }
  };
  void attempt();
  return () => {
    alive = false;
    stopWaiting();
  };
}

/** Fires when the browser comes back online or the tab comes back into view. */
export const onConnectionOrTabBack = (retry: () => void) => {
  const onVisible = () => {
    if (document.visibilityState === "visible") {
      retry();
    }
  };
  window.addEventListener("online", retry);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.removeEventListener("online", retry);
    document.removeEventListener("visibilitychange", onVisible);
  };
};
