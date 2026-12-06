// What a notification tap does, kept out of sw.ts so it can be unit tested.
// The shapes below are the parts of the service worker Clients API we use,
// written out so this file type checks under both the DOM and WebWorker libs.

interface WindowLike {
  focus(): Promise<unknown>;
  navigate(url: string): Promise<WindowLike | null>;
}

interface ClientsLike {
  matchAll(options: {
    includeUncontrolled?: boolean;
    type: "window";
  }): Promise<readonly WindowLike[]>;
  openWindow(url: string): Promise<unknown>;
}

// WindowClient.navigate rejects for a window this worker doesn't control
// (an app tab opened before the worker took over, or one opened by a hard
// reload), so only controlled windows are navigated. Any other case, or a
// navigate or focus that fails, opens the URL in a new window instead.
export const openNotificationUrl = async (
  clients: ClientsLike,
  url: string
): Promise<unknown> => {
  const [controlled] = await clients.matchAll({ type: "window" });
  if (controlled) {
    try {
      const navigated = await controlled.navigate(url);
      return await (navigated ?? controlled).focus();
    } catch {
      // Fall through to a new window.
    }
  }
  return clients.openWindow(url);
};
