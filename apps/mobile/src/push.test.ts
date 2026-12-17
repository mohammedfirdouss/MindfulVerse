import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  removeItem: (k: string) => void store.delete(k),
  setItem: (k: string, v: string) => void store.set(k, v),
});

const { calls, phone } = vi.hoisted(() => ({
  calls: [] as string[],
  phone: {
    online: true,
    /** Holds a running token delete until it is called. */
    release: null as (() => void) | null,
    slowDelete: false,
    /** This phone's reminder belongs to another account. */
    taken: false,
  },
}));

// Partial fakes: `as never` lets the typed vi.mock accept them.
vi.mock(import("expo-constants"), () => ({
  default: {
    expoConfig: {
      android: { googleServicesFile: "made-up.json" },
      extra: { eas: { projectId: "made-up" } },
    },
  } as never,
}));
vi.mock(
  import("react-native"),
  () => ({ Platform: { OS: "android" } }) as never
);
vi.mock(
  import("expo-notifications"),
  () =>
    ({
      AndroidImportance: { DEFAULT: 3 },
      getExpoPushTokenAsync: async () => {
        calls.push("get token");
        if (!phone.online) {
          throw new Error("offline");
        }
        return { data: "ExponentPushToken[new]", type: "expo" };
      },
      getPermissionsAsync: async () => ({ status: "granted" }),
      setAutoServerRegistrationEnabledAsync: async (on: boolean) => {
        calls.push(`auto ${on}`);
      },
      setNotificationChannelAsync: async () => null,
      unregisterForNotificationsAsync: async () => {
        calls.push("unregister");
        if (phone.slowDelete) {
          await new Promise<void>((resolve) => {
            phone.release = resolve;
          });
        }
        if (!phone.online) {
          throw new Error("SERVICE_NOT_AVAILABLE");
        }
        calls.push("unregistered");
      },
    }) as never
);
vi.mock(import("@mindfulverse/core/sync/backend"), () => ({
  backend: {
    database: async () => ({
      from: () => ({
        delete: () => ({ eq: async () => ({ error: null }) }),
        insert: async () => ({
          error: phone.taken ? { code: "23505", message: "duplicate" } : null,
        }),
      }),
    }),
    invoke: async () => ({ error: null }),
  } as never,
}));

import { dropPushToken, enableReminder, finishPushTokenDrop } from "./push";

beforeEach(() => {
  store.clear();
  calls.length = 0;
  phone.online = true;
  phone.slowDelete = false;
  phone.release = null;
  phone.taken = false;
});

describe(dropPushToken, () => {
  it("stops Expo linking a new token, then deletes this one", async () => {
    await dropPushToken();
    expect(calls).toStrictEqual(["auto false", "unregister", "unregistered"]);
    await finishPushTokenDrop();
    expect(calls).toHaveLength(3); // done: nothing to retry
  });

  it("is finished later when the phone was offline", async () => {
    phone.online = false;
    await dropPushToken();
    expect(calls).not.toContain("unregistered");

    phone.online = true;
    await finishPushTokenDrop();
    expect(calls.at(-1)).toBe("unregistered");
  });
});

describe("turning the reminder on after a dropped token", () => {
  it("cancels a drop still owed, so the new token keeps working", async () => {
    phone.online = false;
    await dropPushToken();
    phone.online = true;

    await expect(enableReminder("07:00")).resolves.toStrictEqual({
      error: null,
      welcomed: true,
    });
    calls.length = 0;
    await finishPushTokenDrop();
    expect(calls).toStrictEqual([]);
  });

  it("waits for a drop still running before fetching a token", async () => {
    phone.slowDelete = true;
    void dropPushToken();
    const turnedOn = enableReminder("07:00");
    await vi.waitFor(() => expect(phone.release).not.toBeNull());
    expect(calls).not.toContain("get token");

    phone.release?.();
    await turnedOn;
    expect(calls.indexOf("get token")).toBeGreaterThan(
      calls.indexOf("unregistered")
    );
  });

  it("still owes the drop when no new token could be fetched", async () => {
    phone.online = false;
    await dropPushToken();
    const { error } = await enableReminder("07:00");
    expect(error).not.toBeNull();

    phone.online = true;
    await finishPushTokenDrop();
    expect(calls.at(-1)).toBe("unregistered");
  });

  it("drops the token again when the reminder is another account's", async () => {
    phone.taken = true;
    const { error } = await enableReminder("07:00");
    expect(error).toContain("another account");
    expect(calls.at(-1)).toBe("unregistered");
  });
});
