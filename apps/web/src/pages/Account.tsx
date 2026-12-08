import { track } from "@mindfulverse/core/analytics";
import { leaveCircle } from "@mindfulverse/core/circles";
import { useAccount } from "@mindfulverse/core/sync/auth";
import { backend } from "@mindfulverse/core/sync/backend";
import { deleteAccount } from "@mindfulverse/core/sync/deleteAccount";
import {
  getSyncStatus,
  onSyncStatus,
  resolveOwnerMismatch,
  statusLabel,
  syncNow,
} from "@mindfulverse/core/sync/engine";
import type { SyncStatus } from "@mindfulverse/core/sync/engine";
// /account — optional identity. The whole app works signed-out; an account
// only backs up your journal and progress across devices.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import FeedbackLink from "../components/FeedbackLink";
import {
  disableReminder,
  enableReminder,
  getReminder,
  pushSupport,
  updateReminderTime,
} from "../lib/push";
import { getTheme, setTheme } from "../lib/theme";
import type { Theme } from "../lib/theme";
import {
  confirmEmail,
  forgetSession,
  recheckUser,
  resetPassword,
  sendCode,
  signIn,
  signInWithGoogle,
  signOut as endSession,
  signUp,
} from "../platform/neon";
import type { SignInOutcome } from "../platform/neon";

const MIN_PASSWORD_LENGTH = 8;
type Mode = "signin" | "signup" | "reset";

function notificationsBlocked(): boolean {
  return "Notification" in window && Notification.permission === "denied";
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function Account() {
  const { user, loading, refresh } = useAccount();
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus());
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const [reminderOn, setReminderOn] = useState(false);
  const [reminderTime, setReminderTime] = useState("07:00");
  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [reminderBlocked, setReminderBlocked] = useState(notificationsBlocked);
  // The time last saved to the subscription — edits commit on blur, and only
  // when they actually differ.
  const savedTime = useRef("07:00");

  useEffect(() => {
    document.title = "Account | MindfulVerse";
  }, []);

  // Fire sync_done only when the status actually transitions to a terminal
  // state, never on every render/poll.
  const prevStatus = useRef<SyncStatus>(status);
  useEffect(
    () =>
      onSyncStatus((s) => {
        if (s !== prevStatus.current && (s === "synced" || s === "error")) {
          track({ ok: s === "synced", type: "sync_done" });
        }
        prevStatus.current = s;
        setStatus(s);
      }),
    []
  );

  useEffect(() => {
    if (!user || pushSupport() !== "ok") {
      return;
    }
    getReminder()
      .then((r) => {
        if (r) {
          setReminderOn(true);
          setReminderTime(r.time);
          savedTime.current = r.time;
        }
      })
      .catch(() => {
        /* no existing subscription on this device — leave defaults */
      });
  }, [user]);

  async function toggleReminder(next: boolean) {
    setReminderBusy(true);
    setReminderError(null);
    try {
      if (next) {
        const { error: failure, welcomed } = await enableReminder(reminderTime);
        if (failure) {
          if (notificationsBlocked()) {
            setReminderBlocked(true);
          } else if (failure === "Notifications were not allowed.")
          // Prompt dismissed without choosing — not blocked, so it can be asked again.
          {
            setReminderError(
              "Notifications weren't allowed. Try again and choose Allow."
            );
          } else {
            setReminderError(failure);
          }
          return;
        }
        track({ enabled: true, type: "reminder_set" });
        setReminderOn(true);
        savedTime.current = reminderTime;
        setReminderNotice(
          welcomed ? "Sent today’s verse so you can see it." : null
        );
      } else {
        await disableReminder();
        track({ enabled: false, type: "reminder_set" });
        setReminderOn(false);
        setReminderNotice(null);
      }
    } catch {
      setReminderError("Couldn't set the reminder. Try again.");
    } finally {
      setReminderBusy(false);
    }
  }

  // With the reminder already on, a time edit must reach the stored
  // subscription — otherwise pushes keep firing at the old time.
  // Called on blur, not per keystroke: time inputs fire change for each
  // segment edit, and each update would be a racing network write.
  async function commitReminderTime(time: string) {
    if (!reminderOn || !time || time === savedTime.current) {
      return;
    }
    setReminderBusy(true);
    setReminderError(null);
    try {
      const { error: failure } = await updateReminderTime(time);
      if (failure) {
        setReminderError(failure);
        return;
      }
      savedTime.current = time;
      setReminderNotice("Saved.");
    } catch {
      setReminderError("Couldn't save the time. Try again.");
    } finally {
      setReminderBusy(false);
    }
  }

  // Only promise a backup once the first sync actually landed.
  function signedInNotice(): string {
    return getSyncStatus() === "synced"
      ? "Signed in. Your journal is backed up."
      : "Signed in.";
  }

  function switchMode(next: Mode) {
    setMode(next);
    setPassword("");
    setOtp("");
    setResetCodeSent(false);
    setError(null);
    setNotice(null);
  }

  async function finishSignIn(type: "account_signin" | "account_signup") {
    track({ method: "password", type });
    setPendingVerification(false);
    setMode("signin");
    setResetCodeSent(false);
    setOtp("");
    setPassword("");
    await refresh();
    await syncNow();
    setNotice(signedInNotice());
  }

  async function submitForm(send: () => Promise<string | null>) {
    setError(null);
    setBusy(true);
    try {
      const problem = await send();
      if (problem) {
        setNotice(null);
        setError(problem);
      }
    } finally {
      setBusy(false);
    }
  }

  async function settle(
    { needsCode, problem }: SignInOutcome,
    type: "account_signin" | "account_signup"
  ): Promise<string | null> {
    if (problem) {
      return problem;
    }
    if (needsCode) {
      setOtp("");
      setPendingVerification(true);
      setNotice("Check your email for a 6-digit code.");
    } else {
      await finishSignIn(type);
    }
    return null;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    void submitForm(async () => {
      if (mode === "signup") {
        return await settle(await signUp(email, password), "account_signup");
      }
      if (mode === "signin") {
        return await settle(await signIn(email, password), "account_signin");
      }
      if (resetCodeSent) {
        return await settle(
          await resetPassword(email, otp, password),
          "account_signin"
        );
      }
      const problem = await sendCode(email, "forget-password");
      if (!problem) {
        setResetCodeSent(true);
        setNotice(
          "If that email has an account, we’ve sent it a 6-digit code."
        );
      }
      return problem;
    });
  }

  function submitCode(e: React.FormEvent) {
    e.preventDefault();
    void submitForm(async () => {
      const problem = await confirmEmail(email, otp);
      if (!problem) {
        await finishSignIn("account_signup");
      }
      return problem;
    });
  }

  function resendCode() {
    void submitForm(async () => {
      const problem = await sendCode(
        email,
        pendingVerification ? "email-verification" : "forget-password"
      );
      if (!problem) {
        setOtp("");
        setNotice("We’ve sent a new code. Use the latest one.");
      }
      return problem;
    });
  }

  async function google() {
    track({ method: "google", type: "account_signin" });
    await submitForm(signInWithGoogle);
  }

  async function resolveSwitch(choice: "merge" | "fresh") {
    if (choice === "fresh") {
      // oxlint-disable-next-line no-alert -- native confirm is the intended destructive-action prompt
      const sure = window.confirm(
        "Start fresh? This clears this device. The other account’s backup stays safe."
      );
      if (!sure) {
        return;
      }
    }
    setBusy(true);
    try {
      await resolveOwnerMismatch(choice);
      setNotice(
        choice === "merge"
          ? "Merged into your account."
          : "This device now shows this account’s backup."
      );
    } finally {
      setBusy(false);
    }
  }

  // Drop the push subscription first: once signed out, RLS no longer lets us
  // delete our own row, and it would keep receiving reminders.
  async function dropReminder() {
    try {
      await disableReminder();
      setReminderOn(false);
    } catch {
      /* best effort: signing out must proceed regardless */
    }
  }

  async function signOut() {
    await dropReminder();
    await submitForm(async () => {
      const problem = await endSession();
      if (!problem) {
        track({ type: "account_signout" });
        await refresh();
        setNotice("Signed out. Your entries stay on this device.");
      }
      return problem;
    });
  }

  async function deleteMyData() {
    if (!user) {
      return;
    }
    // oxlint-disable-next-line no-alert -- native confirm is the intended destructive-action prompt
    const sure = window.confirm(
      `Delete the account for ${user.email}? This deletes your email and sign-in, your synced journal and progress, your reminders and any circles you started. It can't be undone. This device keeps its entries.`
    );
    if (!sure) {
      return;
    }
    setBusy(true);
    try {
      // Another tab may have signed in as someone else since this was shown.
      let now: typeof user | null;
      try {
        now = await recheckUser();
      } catch {
        setNotice(null);
        setError("Couldn't reach the server. Nothing was deleted.");
        return;
      }
      if (now?.id !== user.id) {
        await refresh();
        setNotice(null);
        setError("You're no longer signed in to that account here.");
        return;
      }
      // Only sign out once every delete succeeded — signing out on a partial
      // failure would strand data the user believes is gone.
      const [circles, ...rest] = await Promise.all([
        backend.database
          .from("circles")
          .delete()
          .eq("owner_id", user.id)
          .select("code"),
        backend.database
          .from("journal_entries")
          .delete()
          .eq("user_id", user.id),
        backend.database.from("progress").delete().eq("user_id", user.id),
        backend.database
          .from("push_subscriptions")
          .delete()
          .eq("user_id", user.id),
      ]);
      if (circles.error || rest.some((r) => r.error)) {
        setNotice(null);
        setError("Couldn't delete everything. Please try again.");
        return;
      }
      // A deleted circle no longer exists for anyone, this device included.
      const deleted = (circles.data ?? []) as { code: string }[];
      for (const c of deleted) {
        leaveCircle(c.code);
      }
      // Then the account itself: the email and sign-in.
      if (!(await deleteAccount(user.id))) {
        setNotice(null);
        setError(
          "Your synced data is deleted, but the account couldn't be. Please try again."
        );
        return;
      }
      setError(null);
      await dropReminder();
      await forgetSession();
      track({ type: "account_signout" });
      await refresh();
      setNotice("Your account is deleted. Entries on this device stay here.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="stack account-page">
        <header>
          <h1>Your account</h1>
        </header>
        <div className="auth-card">
          <p className="soft" style={{ margin: 0 }}>
            Loading…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="stack account-page">
      <header>
        <h1>
          {user
            ? "Your account"
            : mode === "signup"
              ? "Create account"
              : mode === "reset"
                ? "Set a new password"
                : "Sign in"}
        </h1>
      </header>

      {notice && (
        <div className="notice-wash">
          <p>{notice}</p>
        </div>
      )}

      {user ? (
        <div className="auth-card stack">
          <div>
            <div style={{ fontSize: "1.1rem", fontWeight: 600 }}>
              {user.name ?? user.email}
            </div>
            {user.name && (
              <div className="soft" style={{ fontSize: ".9rem" }}>
                {user.email}
              </div>
            )}
          </div>

          {statusLabel(status) && (
            <p className="soft" style={{ margin: 0 }}>
              {statusLabel(status)}
            </p>
          )}

          {status === "switched-account" && (
            <div className="notice-wash stack">
              <p className="soft" style={{ margin: 0 }}>
                This device has entries from another account. Nothing syncs
                until you choose.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void resolveSwitch("merge")}
                >
                  Merge them
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => void resolveSwitch("fresh")}
                >
                  Start fresh
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="form-error" role="alert" aria-live="assertive">
              {error}
            </p>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="btn secondary"
              onClick={() => void syncNow()}
              disabled={status === "syncing"}
            >
              Sync now
            </button>
            <Link to="/journal" className="btn secondary">
              Export journal
            </Link>
          </div>

          <div className="auth-section stack">
            <div>
              <div style={{ fontWeight: 600 }}>
                Daily verse reminder
                {reminderOn && <span className="soft"> (on)</span>}
              </div>
            </div>
            {pushSupport() === "needs-install" && (
              <ol className="soft" style={{ margin: 0, paddingLeft: 20 }}>
                <li>
                  Tap <strong>Share</strong> in Safari.
                </li>
                <li>
                  Choose <strong>Add to Home Screen</strong>.
                </li>
                <li>Open it from your Home Screen and turn it on here.</li>
              </ol>
            )}
            {pushSupport() === "unsupported" && (
              <p className="soft" style={{ margin: 0 }}>
                This browser can&rsquo;t show notifications.
              </p>
            )}
            {pushSupport() === "ok" && reminderBlocked && !reminderOn && (
              <p className="soft" style={{ margin: 0 }}>
                Notifications are blocked. Allow them in site settings, then
                reload.
              </p>
            )}
            {pushSupport() === "ok" && !reminderBlocked && !reminderOn && (
              <div
                style={{
                  alignItems: "center",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <label
                  htmlFor="reminder-time"
                  style={{ alignItems: "center", display: "flex", gap: 8 }}
                >
                  <span>Remind me at</span>
                  <input
                    id="reminder-time"
                    type="time"
                    min="00:00"
                    step={1800}
                    className="field-input"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    style={{ width: "auto" }}
                  />
                </label>
                <button
                  type="button"
                  className="btn"
                  disabled={reminderBusy || !reminderTime}
                  onClick={() => void toggleReminder(true)}
                >
                  {reminderBusy ? "Turning on…" : "Turn on"}
                </button>
              </div>
            )}
            {pushSupport() === "ok" && reminderOn && (
              <div
                style={{
                  alignItems: "center",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <label
                  htmlFor="reminder-time"
                  style={{ alignItems: "center", display: "flex", gap: 8 }}
                >
                  <span>Every day at</span>
                  <input
                    id="reminder-time"
                    type="time"
                    min="00:00"
                    step={1800}
                    className="field-input"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    onBlur={(e) => void commitReminderTime(e.target.value)}
                    style={{ width: "auto" }}
                  />
                </label>
                <button
                  type="button"
                  className="link-btn"
                  disabled={reminderBusy}
                  onClick={() => void toggleReminder(false)}
                >
                  Turn off
                </button>
              </div>
            )}
            {pushSupport() === "ok" && !reminderBlocked && (
              <p className="soft" style={{ margin: 0 }}>
                Reminders go out on the hour and half hour.
              </p>
            )}
            {reminderNotice && (
              <p className="soft" style={{ margin: 0 }}>
                {reminderNotice}
              </p>
            )}
            {reminderError && (
              <p className="form-error" role="alert" aria-live="assertive">
                {reminderError}
              </p>
            )}
          </div>

          <div
            className="auth-section"
            style={{
              alignItems: "center",
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <button type="button" className="btn ghost" onClick={signOut}>
              Sign out
            </button>
            <button
              type="button"
              className="btn ghost"
              style={{ color: "var(--kola)" }}
              onClick={deleteMyData}
              disabled={busy}
            >
              Delete account
            </button>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 20px" }}>
            <FeedbackLink subject="About my MindfulVerse account" />
            <Link
              to="/privacy"
              className="soft"
              style={{ fontSize: ".9rem", textDecoration: "underline" }}
            >
              Privacy
            </Link>
          </div>
        </div>
      ) : (
        <div className="auth-card stack">
          {pendingVerification ? (
            <form className="stack" onSubmit={submitCode}>
              <p className="soft" style={{ margin: 0 }}>
                Enter the 6-digit code we emailed to {email}.
              </p>
              <label className="field otp" htmlFor="account-otp">
                <span className="field-label">Verification code</span>
                <input
                  id="account-otp"
                  className="field-input"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="123456"
                  required
                />
              </label>
              {error && (
                <p className="form-error" role="alert" aria-live="assertive">
                  {error}
                </p>
              )}
              <button
                className="btn"
                type="submit"
                disabled={busy}
                style={{ width: "100%" }}
              >
                {busy ? "Verifying…" : "Verify & sign in"}
              </button>
              <p
                className="soft"
                style={{ fontSize: ".95rem", margin: 0, textAlign: "center" }}
              >
                <button
                  type="button"
                  className="link-btn"
                  disabled={busy}
                  onClick={resendCode}
                >
                  Send a new code
                </button>
                {" or "}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setPendingVerification(false);
                    setOtp("");
                    setError(null);
                    setNotice(null);
                  }}
                >
                  use a different email
                </button>
                <br />
                No code? You may already have an account.{" "}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setPendingVerification(false);
                    switchMode("signin");
                  }}
                >
                  Sign in
                </button>
              </p>
            </form>
          ) : (
            <>
              <form className="stack" onSubmit={submit}>
                <label className="field" htmlFor="account-email">
                  <span className="field-label">Email</span>
                  <input
                    id="account-email"
                    className="field-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                  />
                </label>
                {mode === "reset" && resetCodeSent && (
                  <label className="field otp" htmlFor="account-reset-code">
                    <span className="field-label">Code from the email</span>
                    <input
                      id="account-reset-code"
                      className="field-input"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="123456"
                      required
                    />
                  </label>
                )}
                {(mode !== "reset" || resetCodeSent) && (
                  <label className="field" htmlFor="account-password">
                    <span className="field-label">
                      {mode === "reset" ? "New password" : "Password"}
                    </span>
                    <input
                      id="account-password"
                      className="field-input"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={
                        mode === "signin" ? "current-password" : "new-password"
                      }
                      minLength={
                        mode === "signin" ? undefined : MIN_PASSWORD_LENGTH
                      }
                      placeholder={
                        mode === "signin"
                          ? ""
                          : `At least ${MIN_PASSWORD_LENGTH} characters`
                      }
                      required
                    />
                  </label>
                )}
                {error && (
                  <p className="form-error" role="alert" aria-live="assertive">
                    {error}
                  </p>
                )}
                <button
                  className="btn"
                  type="submit"
                  disabled={busy}
                  style={{ width: "100%" }}
                >
                  {busy
                    ? "Please wait…"
                    : mode === "signup"
                      ? "Create account"
                      : mode === "signin"
                        ? "Sign in"
                        : resetCodeSent
                          ? "Save and sign in"
                          : "Email me a code"}
                </button>
                {mode === "signin" && (
                  <p
                    className="soft"
                    style={{
                      fontSize: ".95rem",
                      margin: "4px 0 0",
                      textAlign: "center",
                    }}
                  >
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => switchMode("reset")}
                    >
                      Forgot your password?
                    </button>
                  </p>
                )}
                <p
                  className="soft"
                  style={{
                    fontSize: ".95rem",
                    margin: "4px 0 0",
                    textAlign: "center",
                  }}
                >
                  {mode === "signin" ? (
                    <>
                      New here?{" "}
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => switchMode("signup")}
                      >
                        Create an account
                      </button>
                    </>
                  ) : (
                    <>
                      {resetCodeSent && (
                        <>
                          No email?{" "}
                          <button
                            type="button"
                            className="link-btn"
                            disabled={busy}
                            onClick={resendCode}
                          >
                            Send a new code
                          </button>
                          <br />
                        </>
                      )}
                      {mode === "signup"
                        ? "Already have an account?"
                        : "Remembered it?"}{" "}
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => switchMode("signin")}
                      >
                        Sign in
                      </button>
                    </>
                  )}
                </p>
              </form>

              {mode !== "reset" && (
                <>
                  <div className="or-divider">or</div>
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={google}
                    style={{ width: "100%" }}
                  >
                    <GoogleMark />
                    Continue with Google
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}

      <Appearance />

      <p className="soft" style={{ fontSize: ".9rem", margin: "12px 0 0" }}>
        We anonymously count days the app is opened. Your writing stays on this
        device unless you sync.
      </p>
    </div>
  );
}

/** Light or night. Lives here rather than as a floating button on every page. */
function Appearance() {
  const [theme, setThemeState] = useState<Theme>(getTheme);
  const choose = (t: Theme) => {
    setTheme(t);
    setThemeState(t);
  };
  return (
    <section className="auth-section stack" aria-labelledby="appearance-title">
      <h2 id="appearance-title" style={{ fontSize: "1.1rem" }}>
        Appearance
      </h2>
      <div
        className="appearance-choices"
        role="radiogroup"
        aria-labelledby="appearance-title"
      >
        {(["light", "dark"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={theme === t}
            className={
              theme === t ? "appearance-choice on" : "appearance-choice"
            }
            onClick={() => choose(t)}
          >
            {t === "light" ? "Light" : "Night"}
          </button>
        ))}
      </div>
    </section>
  );
}
