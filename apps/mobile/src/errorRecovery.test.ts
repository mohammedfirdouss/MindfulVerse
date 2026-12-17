import { beforeEach, describe, expect, it, vi } from "vitest";

import { errorText, homeIsOpen } from "./errorRecovery";
import { openTab } from "./openTab";
import { readThemePref } from "./theme";

// theme.ts needs react-native only for the phone's own colour scheme.
vi.mock(import("react-native"), () => ({
  useColorScheme: (() => "light") as never,
}));

describe("error screen text", () => {
  it("says what happened, that saved writing is kept, and what to do", () => {
    expect(errorText.title).toBe("Something went wrong");
    expect(errorText.saved).toBe("Your saved writing is still on this phone.");
    expect(errorText.retry).toBe("Try again");
    expect(errorText.home).toBe("Go home");
  });
});

describe("going home from the error screen", () => {
  it("closes the broken screen, then switches to the Home tab", () => {
    const calls: string[] = [];
    openTab(
      {
        dismissTo: (href) => calls.push(`dismissTo ${href}`),
        navigate: (href) => calls.push(`navigate ${href}`),
      },
      "/"
    );
    expect(calls).toStrictEqual(["dismissTo /", "navigate /"]);
  });

  it("opens the journal tab the same way", () => {
    const calls: string[] = [];
    openTab(
      {
        dismissTo: (href) => calls.push(`dismissTo ${href}`),
        navigate: (href) => calls.push(`navigate ${href}`),
      },
      "/journal"
    );
    expect(calls).toStrictEqual(["dismissTo /journal", "navigate /journal"]);
  });

  it("stays put until the person asks for Home", () => {
    expect(homeIsOpen(false, "/")).toBeFalsy();
  });

  it("waits for the broken screen to be left before drawing again", () => {
    expect(homeIsOpen(true, "/journal")).toBeFalsy();
    expect(homeIsOpen(true, "/")).toBeTruthy();
  });
});

describe("the theme the error screen reads for itself", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the saved choice", () => {
    vi.stubGlobal("localStorage", { getItem: () => "dark" });
    expect(readThemePref()).toBe("dark");
  });

  it("falls back to light when storage is missing or broken", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(readThemePref()).toBe("light");
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("storage is broken");
      },
    });
    expect(readThemePref()).toBe("light");
  });
});
