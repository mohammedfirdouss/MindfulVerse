import { isDuplicateKeyError } from "@mindfulverse/core/dbErrors";
import { reminderTimeChange } from "@mindfulverse/core/reminderTime";
import { backend } from "@mindfulverse/core/sync/backend";
// Daily-reminder registration for native, mirroring apps/web/src/lib/push.ts
// (same function names and results) over the Phase 3 contract:
// one push_subscriptions row per device+account, endpoint = Expo push token,
// platform = 'expo', keys omitted, user_id defaulted by the server.
//
// Push on Android needs (README "Push"):
//   - an EAS project id in app config `extra.eas.projectId` (present);
//   - FCM: google-services.json referenced by `android.googleServicesFile`
//     (app.config.js: the GOOGLE_SERVICES_JSON EAS file env var, or the local
//     file), plus an FCM V1 service-account key uploaded to EAS credentials;
//   - the push_subscriptions migration and the send-reminders function applied
//     to the Neon project.
// pushSupport() is "not-configured" until android.googleServicesFile is set
// (without it getExpoPushTokenAsync fails on Android with "Default FirebaseApp
// is not initialized"), and "no-project" without a project id. iOS is not
// shipping yet: its APNs setup can't be detected from app config, so it is
// "not-configured" too. For anything but "ok", the reminder is scheduled on
// the phone instead (localReminder.ts).
// Push being configured does not mean it delivers. When enableReminder() fails,
// or succeeds without the test push going out (`welcomed` false), reminder.ts
// also schedules the on-device reminder as a backstop. The first daily verse
// push that arrives cancels the backstop.
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { NOT_ALLOWED } from "./reminderModel";

const TOKEN_KEY = "mindfulverse.expoPushToken.v1";
// send-reminders sets no channelId, and Expo delivers those to the "default"
// channel, so configure that one rather than a named channel.
export const REMINDER_CHANNEL = "default";

export type PushSupport = "ok" | "no-project" | "not-configured";

function projectId(): string | null {
  const fromExtra = (
    Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined
  )?.eas?.projectId;
  return fromExtra ?? Constants.easConfig?.projectId ?? null;
}

/** True when this build carries the native push credentials config. */
function fcmConfigured(): boolean {
  if (Platform.OS !== "android") {
    return false;
  } // iOS (APNs) isn't shipping yet
  return !!Constants.expoConfig?.android?.googleServicesFile;
}

export function pushSupport(): PushSupport {
  if (!projectId()) {
    return "no-project";
  }
  return fcmConfigured() ? "ok" : "not-configured";
}

const NOT_AVAILABLE_MESSAGE =
  "Reminders aren’t available in this version of the app yet.";
const TOKEN_FAILED_MESSAGE =
  "Couldn’t set up reminders on this phone right now. Please try again later.";

/** The token this device last registered, without prompting. */
function storedToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== "android") {
    return;
  }
  // Android 8+: notifications need a channel; Android 13+ shows the
  // permission prompt only once a channel exists.
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    importance: Notifications.AndroidImportance.DEFAULT,
    name: "Daily reminder",
  });
}

const DROP_KEY = "mindfulverse.pushTokenDrop.v1";
let dropping: Promise<void> | null = null;

function dropOwed(): boolean {
  try {
    return localStorage.getItem(DROP_KEY) !== null;
  } catch {
    return false;
  }
}

function setDropOwed(owed: boolean): void {
  try {
    if (owed) {
      localStorage.setItem(DROP_KEY, "1");
    } else {
      localStorage.removeItem(DROP_KEY);
    }
  } catch {
    /* storage blocked: the drop is simply not retried */
  }
}

async function runDrop(): Promise<void> {
  try {
    // First, or Expo would link this phone's next token to the old reminder.
    await Notifications.setAutoServerRegistrationEnabledAsync(false);
    await Notifications.unregisterForNotificationsAsync();
    setDropOwed(false);
  } catch {
    /* Google is out of reach: finishPushTokenDrop tries again */
  } finally {
    dropping = null;
  }
}

/** Makes this phone's push token stop working, for a sign-out that couldn't
 *  delete the reminder on the server. Never rejects. */
export function dropPushToken(): Promise<void> {
  setDropOwed(true);
  dropping ??= runDrop();
  return dropping;
}

/** Deleting a token needs the network too, so an offline sign-out finishes
 *  here: at launch and when the connection returns. */
export async function finishPushTokenDrop(): Promise<void> {
  if (dropOwed()) {
    await dropPushToken();
  }
}

type TokenResult =
  | { token: string; error: null }
  | { token: null; error: string };

/** Asks permission (if needed) and returns this device's Expo push token. */
async function obtainToken(): Promise<TokenResult> {
  const id = projectId();
  if (!id || pushSupport() !== "ok") {
    return { error: NOT_AVAILABLE_MESSAGE, token: null };
  }
  await ensureChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== "granted") {
    return { error: NOT_ALLOWED, token: null };
  }
  // A drop still running would delete the token fetched here, and one still
  // owed must not run after it.
  await dropping;
  const owed = dropOwed();
  setDropOwed(false);
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({
      projectId: id,
    });
    try {
      localStorage.setItem(TOKEN_KEY, data);
    } catch {
      /* re-fetched next time */
    }
    return { error: null, token: data };
  } catch (error) {
    // Typically missing/invalid FCM config in this build. The raw message
    // ("Default FirebaseApp is not initialized…") means nothing to a reader.
    console.warn("[push] getExpoPushTokenAsync failed:", error);
    setDropOwed(owed);
    return { error: TOKEN_FAILED_MESSAGE, token: null };
  }
}

export async function getReminder(): Promise<{ time: string } | null> {
  const token = storedToken();
  if (!token) {
    return null;
  }
  const db = await backend.database();
  const { data, error } = await db
    .from("push_subscriptions")
    .select("reminder_time")
    .eq("endpoint", token)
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

/** Registers this device for a daily reminder at `time` ("HH:MM", local).
 *  Must be signed in (RLS). */
export async function enableReminder(time: string): Promise<EnableResult> {
  const got = await obtainToken();
  if (got.error !== null) {
    return { error: got.error, welcomed: false };
  }
  const { token } = got;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // endpoint is the PK: delete-then-insert acts as an upsert under RLS (as
  // web does). RLS only lets the delete match this account's own row, so if
  // another account still owns this device's token (its sign-out couldn't
  // reach the server), the insert hits the PK. That residual case can only be
  // cleared by that account (sign in, turn off) or by the server pruning it.
  const db = await backend.database();
  await db.from("push_subscriptions").delete().eq("endpoint", token);
  const { error } = await db
    .from("push_subscriptions")
    .insert([
      { endpoint: token, platform: "expo", reminder_time: time, timezone },
    ]);
  if (error) {
    const pkConflict = isDuplicateKeyError(error);
    if (pkConflict) {
      // Fetching the token linked this phone to that account's reminder again.
      await dropPushToken();
    }
    return {
      error: pkConflict
        ? "This phone still has a reminder from another account. Sign in to that account and turn it off, then try again."
        : "Couldn’t turn on the reminder. Please try again.",
      welcomed: false,
    };
  }

  // Today's verse right away, through the same pipeline: doubles as a live
  // end-to-end test. Best effort.
  return { error: null, welcomed: await sendVerseNow(token) };
}

/** Sends today's verse to this phone the way the schedule does, so people
 *  can see that it works. True when the push service took it. */
export async function sendVerseNow(
  token: string | null = storedToken()
): Promise<boolean> {
  if (!token) {
    return false;
  }
  try {
    const { error } = await backend.invoke("send-reminders", {
      endpoint: token,
    });
    return !error;
  } catch {
    return false;
  }
}

/** No-op when this device has no registration. */
export async function updateReminderTime(
  time: string
): Promise<{ error: string | null }> {
  const token = storedToken();
  if (!token) {
    return { error: null };
  }
  const db = await backend.database();
  const { error } = await db
    .from("push_subscriptions")
    .update(reminderTimeChange(time))
    .eq("endpoint", token);
  return { error: error ? error.message : null };
}

export async function disableReminder(): Promise<{ error: string | null }> {
  const token = storedToken();
  if (!token) {
    return { error: null };
  }
  const db = await backend.database();
  const { error } = await db
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", token);
  return { error: error ? error.message : null };
}

/** Forgets this device's cached Expo token (sign-out). The next account to
 *  enable a reminder here fetches it again. */
export function forgetPushToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* nothing stored */
  }
}
