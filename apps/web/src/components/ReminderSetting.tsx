import { track } from "@mindfulverse/core/analytics";
import { REMINDER_TIMES } from "@mindfulverse/core/reminderTime";
import { useEffect, useRef, useState } from "react";

import {
  disableReminder,
  enableReminder,
  getReminder,
  pushSupport,
  sendVerseNow,
  updateReminderTime,
} from "../lib/push";
import { onConnectionOrTabBack, retryWhenBack } from "../lib/retryWhenBack";
import { BellIcon } from "./SettingIcons";
import { SettingRow } from "./SettingRow";

const DEFAULT_TIME = "07:00";
const SENT =
  "We sent today’s verse. If you don’t see it, allow notifications for your browser in this device’s settings.";

const isBlocked = (): boolean =>
  "Notification" in window && Notification.permission === "denied";

const clock = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});
const label = (time: string): string =>
  clock.format(new Date(`2026-01-01T${time}:00Z`));

/** The daily verse: a switch, and its time once it is on. */
export default function ReminderSetting() {
  const support = pushSupport();
  const [on, setOn] = useState(false);
  const [time, setTime] = useState(DEFAULT_TIME);
  const [busy, setBusy] = useState(false);
  // Unusable until the reminder has been read: turning it on again would
  // replace the time already saved.
  const [known, setKnown] = useState(false);
  const [blocked, setBlocked] = useState(isBlocked);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const saved = useRef(DEFAULT_TIME);
  // Saves run one after another, so the last choice is the one that stays.
  const saves = useRef(Promise.resolve());
  const latest = useRef(DEFAULT_TIME);

  useEffect(() => {
    if (support !== "ok") {
      return;
    }
    return retryWhenBack(
      async () => {
        try {
          return await getReminder();
        } catch (error_) {
          setError(
            "Couldn’t check your reminder. Come back when you’re online."
          );
          throw error_;
        }
      },
      (r) => {
        if (r) {
          setOn(true);
          setTime(r.time);
          saved.current = r.time;
          latest.current = r.time;
        }
        setKnown(true);
        setError(null);
      },
      onConnectionOrTabBack
    );
  }, [support]);

  async function attempt(work: () => Promise<void>, failure: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const turnOn = () =>
    attempt(async () => {
      const { error: failure, welcomed } = await enableReminder(time);
      if (failure) {
        if (isBlocked()) {
          setBlocked(true);
        } else {
          setError(
            failure === "Notifications were not allowed."
              ? "Notifications weren’t allowed. Try again and choose Allow."
              : "Couldn’t set the reminder. Try again."
          );
        }
        return;
      }
      track({ enabled: true, type: "reminder_set" });
      saved.current = time;
      latest.current = time;
      setOn(true);
      setNotice(welcomed ? SENT : null);
    }, "Couldn’t set the reminder. Try again.");

  const turnOff = () =>
    attempt(async () => {
      await disableReminder();
      track({ enabled: false, type: "reminder_set" });
      setOn(false);
    }, "Couldn’t turn it off. Try again.");

  const sendNow = () =>
    attempt(async () => {
      if (await sendVerseNow()) {
        setNotice(SENT);
      } else {
        setError("Couldn’t send it. Try again.");
      }
    }, "Couldn’t send it. Try again.");

  function changeTime(chosen: string) {
    setTime(chosen);
    setError(null);
    setNotice(null);
    latest.current = chosen;
    saves.current = saves.current.then(async () => {
      if (latest.current !== chosen) {
        return;
      }
      let failed = true;
      try {
        failed = (await updateReminderTime(chosen)).error !== null;
      } catch {
        /* said below */
      }
      if (!failed) {
        saved.current = chosen;
      }
      if (latest.current !== chosen) {
        return;
      }
      if (failed) {
        latest.current = saved.current;
        setTime(saved.current);
        setError("Couldn’t save the time. Try again.");
      } else {
        setNotice(`Saved. Your verse comes at ${label(chosen)}.`);
      }
    });
  }

  const usable = support === "ok" && (on || !blocked);
  // A time saved before the half-hour schedule stays until it is changed.
  const times = REMINDER_TIMES.includes(time)
    ? REMINDER_TIMES
    : [...REMINDER_TIMES, time].sort();

  return (
    <div className="set-block">
      <SettingRow
        icon={<BellIcon />}
        title={<span id="reminder-title">Daily verse reminder</span>}
        note={on ? undefined : "A verse each day, at a time you choose"}
      >
        {usable && (
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={on}
            aria-labelledby="reminder-title"
            aria-disabled={busy || !known}
            onClick={() => {
              if (!busy && known) {
                void (on ? turnOff() : turnOn());
              }
            }}
          >
            <i />
          </button>
        )}
      </SettingRow>
      <div className="set-more">
        {on && usable && (
          <div className="reminder-time">
            <label htmlFor="reminder-time">Every day at</label>
            <select
              id="reminder-time"
              className="field-input"
              value={time}
              onChange={(e) => changeTime(e.target.value)}
            >
              {times.map((t) => (
                <option key={t} value={t}>
                  {label(t)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="link-btn"
              disabled={busy}
              onClick={() => void sendNow()}
            >
              Send one now
            </button>
          </div>
        )}
        {support === "needs-install" && (
          <ol>
            <li>
              Tap <strong>Share</strong> in Safari.
            </li>
            <li>
              Choose <strong>Add to Home Screen</strong>.
            </li>
            <li>Open it from your Home Screen and turn it on here.</li>
          </ol>
        )}
        {support === "unsupported" && (
          <p>This browser can’t show notifications.</p>
        )}
        {support === "ok" && blocked && !on && (
          <p>
            Notifications are blocked. Allow them in site settings, then reload.
          </p>
        )}
        <p role="status">{notice}</p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
