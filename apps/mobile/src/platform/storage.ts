// globalThis.localStorage over MMKV (synchronous, JSI), so every core module
// that reads or writes localStorage runs unchanged on native.
//
// Semantics kept from the web contract (packages/core/globals.d.ts):
// getItem returns null for a missing key and never throws; removeItem never
// throws; setItem may throw (like a full localStorage) and core callers
// already catch where that must not surface.
import type { createMMKV as CreateMMKV } from "react-native-mmkv";

interface KV {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): unknown;
  clearAll(): void;
  getAllKeys(): string[];
}

function openStore(): KV {
  try {
    // require() inside try: in Expo Go the nitro native module is missing and
    // the import itself throws. v4 API: createMMKV() + remove(), not v3's
    // new MMKV() + delete() (F3). The memory fallback doesn't survive a
    // restart: use a development build (see README).
    const { createMMKV } = require("react-native-mmkv") as {
      createMMKV: typeof CreateMMKV;
    };
    return createMMKV({ id: "mindfulverse" });
  } catch (error) {
    console.warn("[storage] MMKV unavailable, falling back to memory:", error);
    const m = new Map<string, string>();
    return {
      clearAll: () => m.clear(),
      getAllKeys: () => [...m.keys()],
      getString: (k) => m.get(k),
      remove: (k) => m.delete(k),
      set: (k, v) => void m.set(k, v),
    };
  }
}

export const kv: KV = openStore();

export function installLocalStorage(): void {
  // The web preview (expo start --web) has a real localStorage, and it can't be replaced.
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    return;
  }
  const shim = {
    clear(): void {
      kv.clearAll();
    },
    getItem(key: string): string | null {
      try {
        return kv.getString(key) ?? null;
      } catch {
        return null;
      }
    },
    key(index: number): string | null {
      return kv.getAllKeys()[index] ?? null;
    },
    get length(): number {
      return kv.getAllKeys().length;
    },
    removeItem(key: string): void {
      try {
        kv.remove(key);
      } catch {
        /* like localStorage: removing never fails loudly */
      }
    },
    setItem(key: string, value: string): void {
      kv.set(key, String(value));
    },
  };
  (globalThis as { localStorage?: unknown }).localStorage = shim;
}
