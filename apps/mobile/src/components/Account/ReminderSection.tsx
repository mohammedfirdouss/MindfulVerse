import { track } from "@mindfulverse/core/analytics";
import * as Notifications from "expo-notifications";
// Daily verse reminder (web: ReminderSetting): a switch turns it on at the
// default time, then the time can be changed or it can be turned off.
// Ported from web's Account.tsx over src/push.ts (same results). Native
// differences: no "install to Home Screen" / unsupported-browser branches;
// the phone's own schedule stands in or backs push up (src/reminder.ts), and
// a permission the OS will no longer prompt for can only be fixed in Settings.
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Switch, View } from "react-native";

import { getBackstop } from "../../localReminder";
import { pushSupport, sendVerseNow } from "../../push";
import {
  changeReminderTime,
  currentReminder,
  turnReminderOff,
  turnReminderOn,
} from "../../reminder";
import { NOT_ALLOWED } from "../../reminderModel";
import { space, useTheme } from "../../theme";
import { Button, SettingRow } from "../../ui";
import { BellIcon } from "../../ui/icons";
import { DEFAULT_REMINDER_TIME, notificationsBlocked } from "./logic";
import { FormError, LinkButton, Small } from "./parts";
import { TimeStepper } from "./TimeStepper";

const SENT =
  "We sent today’s verse. If you don’t see it, allow notifications for MindfulVerse in this phone’s settings.";
const CHECK_FAILED =
  "Couldn’t check your reminder. Come back to this page when you’re online.";
const SEND_FAILED = "Couldn’t send it. Try again.";

async function permissionBlocked(): Promise<boolean> {
  try {
    return notificationsBlocked(await Notifications.getPermissionsAsync());
  } catch {
    return false;
  }
}

export function ReminderSection() {
  const { colors } = useTheme();
  const [reminderOn, setReminderOn] = useState(false);
  const [reminderTime, setReminderTime] = useState(DEFAULT_REMINDER_TIME);
  // The time last saved to the subscription; a "Save" appears only when the
  // picker differs from it.
  const [savedTime, setSavedTime] = useState(DEFAULT_REMINDER_TIME);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  // Off until the reminder has been read, so it isn't turned on twice.
  const [known, setKnown] = useState(false);
  const knownRef = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);

  const recheckPermission = useCallback(() => {
    void permissionBlocked().then((b) => mounted.current && setBlocked(b));
  }, []);

  const check = useCallback(async () => {
    try {
      const r = await currentReminder();
      if (!mounted.current) {
        return;
      }
      if (r) {
        setReminderOn(true);
        setReminderTime(r.time);
        setSavedTime(r.time);
      }
      knownRef.current = true;
      setKnown(true);
      setError(null);
    } catch {
      if (mounted.current) {
        setError(CHECK_FAILED);
      }
    }
  }, []);

  useEffect(() => {
    recheckPermission();
    void check();
    // Coming back from Settings may have unblocked notifications.
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        recheckPermission();
        if (!knownRef.current) {
          void check();
        }
      }
    });
    return () => sub.remove();
  }, [recheckPermission, check]);

  async function turnOn() {
    setBusy(true);
    setError(null);
    try {
      const { error: failure, welcomed } = await turnReminderOn(reminderTime);
      if (failure) {
        if (await permissionBlocked()) {
          setBlocked(true);
        } else if (failure === NOT_ALLOWED)
        // Prompt dismissed or refused once: the OS can still ask again.
        {
          setError(
            "Notifications weren't allowed. Try again and choose Allow."
          );
        } else {
          setError(failure);
        }
        return;
      }
      track({ enabled: true, type: "reminder_set" });
      setReminderOn(true);
      setSavedTime(reminderTime);
      setNotice(welcomed ? "Sent today’s verse so you can see it." : null);
    } catch {
      setError("Couldn't set the reminder. Try again.");
    } finally {
      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  async function turnOff() {
    setBusy(true);
    setError(null);
    try {
      const { error: offError } = await turnReminderOff();
      if (offError) {
        setError("Couldn't turn it off. Try again.");
        return;
      }
      track({ enabled: false, type: "reminder_set" });
      setReminderOn(false);
      setReminderTime(savedTime);
      setNotice(null);
    } catch {
      setError("Couldn't turn it off. Try again.");
    } finally {
      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  // With the reminder on, a new time must reach the stored subscription,
  // otherwise pushes keep firing at the old time. Committed by an explicit
  // Save (web commits on blur) so stepper taps don't race network writes.
  async function saveTime() {
    if (!reminderOn || reminderTime === savedTime) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: failure } = await changeReminderTime(reminderTime);
      if (failure) {
        setError("Couldn't save the time. Try again.");
        return;
      }
      setSavedTime(reminderTime);
      setNotice("Saved.");
    } catch {
      setError("Couldn't save the time. Try again.");
    } finally {
      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  async function sendNow() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (await sendVerseNow()) {
        setNotice(SENT);
      } else {
        setError(SEND_FAILED);
      }
    } catch {
      setError(SEND_FAILED);
    } finally {
      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  const dirty = reminderOn && reminderTime !== savedTime;
  const usable = !blocked || reminderOn;
  return (
    <View>
      <SettingRow
        icon={BellIcon}
        title="Daily verse reminder"
        note={reminderOn ? undefined : "A verse each day, at a time you choose"}
      >
        {usable ? (
          <Switch
            accessibilityLabel="Daily verse reminder"
            accessibilityHint={
              reminderOn
                ? "Stops the daily reminder on this phone"
                : "Asks to send notifications, then sends a verse each day"
            }
            value={reminderOn}
            disabled={busy || !known}
            onValueChange={(on) => void (on ? turnOn() : turnOff())}
            trackColor={{ false: colors.inkFaint, true: colors.indigo }}
            thumbColor={colors.cottonRaised}
          />
        ) : null}
      </SettingRow>

      <View
        style={{
          gap: space.sm,
          paddingBottom: space.sm,
          paddingLeft: 50,
          paddingRight: 14,
        }}
      >
        {blocked && !reminderOn ? (
          <View style={{ alignItems: "flex-start", gap: space.sm }}>
            <Small>
              Notifications are off for MindfulVerse. Allow them in Settings.
            </Small>
            <Button
              title="Open settings"
              kind="secondary"
              onPress={() => void Linking.openSettings().catch(() => {})}
              accessibilityHint="Opens this app's system settings"
            />
          </View>
        ) : null}

        {reminderOn ? (
          <>
            <TimeStepper
              label="Every day at"
              value={reminderTime}
              onChange={(t) => {
                setReminderTime(t);
                setNotice(null);
              }}
              disabled={busy}
            />
            {dirty ? (
              <View
                style={{
                  alignItems: "center",
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: space.md,
                }}
              >
                <Button
                  title="Save"
                  busy={busy}
                  onPress={() => void saveTime()}
                />
                <LinkButton
                  title="Cancel"
                  disabled={busy}
                  onPress={() => setReminderTime(savedTime)}
                />
              </View>
            ) : (
              <Small>Reminders go out on the hour and half hour.</Small>
            )}
            {pushSupport() === "ok" && getBackstop() !== "push-failed" ? (
              <View style={{ alignItems: "flex-start" }}>
                <LinkButton
                  title="Send one now"
                  hint="Sends today’s verse to this phone now"
                  disabled={busy}
                  onPress={() => void sendNow()}
                />
              </View>
            ) : null}
          </>
        ) : null}

        {notice ? <Small>{notice}</Small> : null}
        <FormError message={error} />
      </View>
    </View>
  );
}
