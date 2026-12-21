// Web Push subscription management. A subscription row belongs to this
// device+account pair; a user can hold one row per device.
import { reminderTimeChange } from "@mindfulverse/core/reminderTime";
import { backend } from "@mindfulverse/core/sync/backend";

import { isIos } from "./isIos";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replaceAll("-", "+").replaceAll("_", "/");
  const raw = atob(b64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const serverKey = (): Uint8Array =>
  urlBase64ToUint8Array(import.meta.env.VITE_VAPID_PUBLIC_KEY ?? "");

/** A subscription only accepts pushes signed with the key it was made with, so
 *  one made before our key changed gets nothing. */
export function madeWithKey(sub: PushSubscription, key: Uint8Array): boolean {
  const made = sub.options.applicationServerKey;
  if (!made) {
    return true;
  }
  const bytes = new Uint8Array(made);
  return bytes.length === key.length && bytes.every((b, i) => b === key[i]);
}

export function pushSupport(): "ok" | "needs-install" | "unsupported" {
  if (
    "Notification" in window &&
    "PushManager" in window &&
    "serviceWorker" in navigator
  ) {
    return "ok";
  }
  // iOS Safari exposes push only to installed (home-screen) PWAs.
  return isIos() ? "needs-install" : "unsupported";
}

async function currentSubscription(): Promise<PushSubscription | null> {
  // Not `ready`: that never settles when the service worker isn't registered,
  // which would hang signing out.
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function getReminder(): Promise<{ time: string } | null> {
  const sub = await currentSubscription();
  if (!(sub && madeWithKey(sub, serverKey()))) {
    return null;
  }
  const db = await backend.database();
  const { data, error } = await db
    .from("push_subscriptions")
    .select("reminder_time")
    .eq("endpoint", sub.endpoint)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data ? { time: data.reminder_time } : null;
}

export interface EnableResult {
  error: string | null;
  /** True when today's verse was pushed to this device immediately. */
  welcomed: boolean;
}

export async function enableReminder(time: string): Promise<EnableResult> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return { error: "Notifications were not allowed.", welcomed: false };
  }
  const reg = await navigator.serviceWorker.ready;
  const key = serverKey();
  let sub = await reg.pushManager.getSubscription();
  if (sub && !madeWithKey(sub, key)) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({
    applicationServerKey: key as BufferSource,
    userVisibleOnly: true,
  });
  const json = sub.toJSON();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // endpoint is the PK: delete-then-insert acts as an upsert under RLS.
  const db = await backend.database();
  await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await db.from("push_subscriptions").insert([
    {
      endpoint: sub.endpoint,
      keys: json.keys,
      reminder_time: time,
      timezone,
    },
  ]);
  // If this insert fails, the browser subscription above still exists and is
  // reused (not re-created) by the next enableReminder() call — self-healing
  // on retoggle, but this attempt still surfaces the error to the caller.
  if (error) {
    return { error: error.message, welcomed: false };
  }

  return { error: null, welcomed: await sendVerseNow() };
}

/** Sends today's verse to this device the way the schedule does, so people can
 *  see that it works. True when the push service took it. */
export async function sendVerseNow(): Promise<boolean> {
  try {
    const sub = await currentSubscription();
    if (!sub) {
      return false;
    }
    const { error } = await backend.invoke("send-reminders", {
      endpoint: sub.endpoint,
    });
    return !error;
  } catch {
    return false;
  }
}

/** Persist a new reminder time for this device's existing subscription.
 *  No-op when the device has no subscription (reminder toggled off). */
export async function updateReminderTime(
  time: string
): Promise<{ error: string | null }> {
  const sub = await currentSubscription();
  if (!sub) {
    return { error: null };
  }
  const db = await backend.database();
  const { error } = await db
    .from("push_subscriptions")
    .update(reminderTimeChange(time))
    .eq("endpoint", sub.endpoint);
  return { error: error ? error.message : null };
}

export async function disableReminder(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) {
    return;
  }
  const db = await backend.database();
  await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}
