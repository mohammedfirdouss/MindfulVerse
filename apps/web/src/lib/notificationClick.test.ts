import type { Mock } from "vitest";
import { describe, expect, it, vi } from "vitest";

import { openNotificationUrl } from "./notificationClick";

interface FakeWindow {
  controlled: boolean;
  focus: Mock<() => Promise<FakeWindow>>;
  navigate: Mock<(url: string) => Promise<FakeWindow>>;
}

const fakeWindow = (controlled: boolean): FakeWindow => {
  const win: FakeWindow = {
    controlled,
    focus: vi.fn(() => Promise.resolve(win)),
    // Mirrors the browser: navigating a window the worker doesn't control
    // rejects with a TypeError.
    navigate: vi.fn(() =>
      controlled
        ? Promise.resolve(win)
        : Promise.reject(new TypeError("Not controlled"))
    ),
  };
  return win;
};

const fakeClients = (windows: FakeWindow[]) => ({
  matchAll: vi.fn((options: { includeUncontrolled?: boolean }) =>
    Promise.resolve(
      options.includeUncontrolled
        ? windows
        : windows.filter((w) => w.controlled)
    )
  ),
  openWindow: vi.fn(() => Promise.resolve(null)),
});

describe(openNotificationUrl, () => {
  it("navigates and focuses a controlled window", async () => {
    const win = fakeWindow(true);
    const clients = fakeClients([win]);
    await openNotificationUrl(clients, "/checkin");
    expect(win.navigate).toHaveBeenCalledWith("/checkin");
    expect(win.focus).toHaveBeenCalledWith();
    expect(clients.openWindow).not.toHaveBeenCalled();
  });

  it("opens a new window when the only window is uncontrolled", async () => {
    const win = fakeWindow(false);
    const clients = fakeClients([win]);
    await openNotificationUrl(clients, "/read/2");
    expect(win.navigate).not.toHaveBeenCalled();
    expect(clients.openWindow).toHaveBeenCalledWith("/read/2");
  });

  it("opens a new window when navigate fails", async () => {
    const win = fakeWindow(true);
    win.navigate.mockRejectedValueOnce(new TypeError("Navigation failed"));
    const clients = fakeClients([win]);
    await openNotificationUrl(clients, "/checkin");
    expect(clients.openWindow).toHaveBeenCalledWith("/checkin");
  });

  it("opens a new window when there is no window", async () => {
    const clients = fakeClients([]);
    await openNotificationUrl(clients, "/checkin");
    expect(clients.openWindow).toHaveBeenCalledWith("/checkin");
  });
});
