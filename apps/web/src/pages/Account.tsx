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

import { ClothMark, Diamond } from "../components/Adire";
import CodeInput from "../components/CodeInput";
import ConfirmDialog from "../components/ConfirmDialog";
import { feedbackHref } from "../components/FeedbackLink";
import ReminderSetting from "../components/ReminderSetting";
import {
  ExportIcon,
  MailIcon,
  MoonIcon,
  ShieldIcon,
  SunIcon,
} from "../components/SettingIcons";
import { SettingRow } from "../components/SettingRow";
import { disableReminder } from "../lib/push";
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

import "./account.css";

const MIN_PASSWORD_LENGTH = 8;
type Mode = "signin" | "signup" | "reset";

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

  const [showPassword, setShowPassword] = useState(false);
  const [asking, setAsking] = useState<"fresh" | null>(null);
  // The person shown in the prompt. Another tab can change who is signed in.
  const [deleting, setDeleting] = useState<{
    email: string;
    id: string;
  } | null>(null);
  // Goes up when the reminder is removed here, so the switch reads it again.
  const [reminderRound, setReminderRound] = useState(0);

  // A question asked about one account never carries over to the next.
  const userId = user?.id;
  useEffect(() => {
    setAsking(null);
    setDeleting(null);
  }, [userId]);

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

  // Only promise a backup once the first sync actually landed.
  function signedInNotice(): string {
    return getSyncStatus() === "synced"
      ? "Signed in. Your journal is backed up."
      : "Signed in.";
  }

  function switchMode(next: Mode) {
    setMode(next);
    setPassword("");
    setShowPassword(false);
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
      setNotice(null);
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
    setAsking(null);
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
      setReminderRound((n) => n + 1);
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

  async function deleteMyData(person: { email: string; id: string }) {
    setDeleting(null);
    setBusy(true);
    try {
      // Another tab may have signed in as someone else since this was shown.
      let now: { id: string } | null | undefined;
      try {
        now = await recheckUser();
      } catch {
        setNotice(null);
        setError("Couldn’t reach the server. Nothing was deleted.");
        return;
      }
      if (now?.id !== person.id) {
        await refresh();
        setNotice(null);
        setError("You’re no longer signed in to that account here.");
        return;
      }
      // Only sign out once every delete succeeded — signing out on a partial
      // failure would strand data the user believes is gone.
      const db = await backend.database();
      const [circles, ...rest] = await Promise.all([
        db.from("circles").delete().eq("owner_id", person.id).select("code"),
        db.from("journal_entries").delete().eq("user_id", person.id),
        db.from("progress").delete().eq("user_id", person.id),
        db.from("push_subscriptions").delete().eq("user_id", person.id),
      ]);
      if (circles.error || rest.some((r) => r.error)) {
        setNotice(null);
        setError("Couldn’t delete everything. Please try again.");
        return;
      }
      // A deleted circle no longer exists for anyone, this device included.
      const deleted = (circles.data ?? []) as { code: string }[];
      for (const c of deleted) {
        leaveCircle(c.code);
      }
      // Then the account itself: the email and sign-in.
      if (!(await deleteAccount(person.id))) {
        setNotice(null);
        setError(
          "Your synced data is deleted, but the account couldn’t be. Please try again."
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

  const title = pendingVerification
    ? "Check your email"
    : mode === "signup"
      ? "Create account"
      : mode === "reset"
        ? "Set a new password"
        : "Sign in";

  if (loading) {
    return (
      <div className="account">
        <h1>Account</h1>
        <p className="soft">Loading…</p>
      </div>
    );
  }

  const problem = error && (
    <p className="form-error" role="alert">
      {error}
    </p>
  );
  const message = notice && (
    <p className="notice-wash account-notice" role="status">
      {notice}
    </p>
  );

  if (user) {
    const name = user.name || user.email;
    return (
      <div className="account account-in">
        <h1 className="sr-only">Your account</h1>
        <section className="cloth account-plate" aria-label="Signed in as">
          <Diamond
            n={[...name][0]?.toLocaleUpperCase() ?? ""}
            className="account-initial"
          />
          <div className="account-who">
            <p className="account-name">{name}</p>
            {user.name && <p className="account-email">{user.email}</p>}
          </div>
          <div className="account-sync">
            <p role="status">{statusLabel(status)}</p>
            <button
              type="button"
              className="btn cloth-quiet"
              onClick={() => void syncNow()}
              disabled={status === "syncing"}
            >
              Sync now
            </button>
          </div>
        </section>

        <div className="account-settings">
          {message}
          {problem}
          {status === "switched-account" && (
            <div className="notice-wash stack">
              <p>
                This device has entries from another account. Nothing syncs
                until you choose.
              </p>
              <div className="account-choices">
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
                  onClick={() => setAsking("fresh")}
                >
                  Start fresh
                </button>
              </div>
            </div>
          )}

          <div className="set-group">
            <ReminderSetting key={reminderRound} />
            <Appearance />
          </div>
          <div className="set-group">
            <SettingRow
              icon={<ExportIcon />}
              title="Export your journal"
              note="As a PDF or plain text"
              to="/journal"
            />
            <SettingRow
              icon={<MailIcon />}
              title="Send feedback"
              href={feedbackHref("About my MindfulVerse account")}
            />
            <SettingRow icon={<ShieldIcon />} title="Privacy" to="/privacy" />
            <SettingRow
              icon={<ShieldIcon />}
              title="Terms of use"
              to="/terms"
            />
          </div>
          <div className="account-leave">
            <button
              type="button"
              className="btn secondary"
              onClick={() => void signOut()}
              disabled={busy}
            >
              Sign out
            </button>
            <button
              type="button"
              className="btn ghost account-delete"
              onClick={() => setDeleting({ email: user.email, id: user.id })}
              disabled={busy}
            >
              Delete account
            </button>
          </div>
          <DeviceNote />
        </div>

        {deleting && (
          <ConfirmDialog
            title="Delete your account?"
            action="Delete account"
            keep="Keep it"
            onConfirm={() => void deleteMyData(deleting)}
            onClose={() => setDeleting(null)}
          >
            <p className="confirm-who">{deleting.email}</p>
            <p>
              This deletes your email and sign-in, your synced journal and
              progress, your reminders and any circles you started. It can’t be
              undone. This device keeps its entries.
            </p>
          </ConfirmDialog>
        )}
        {asking === "fresh" && (
          <ConfirmDialog
            title="Start fresh?"
            action="Clear this device"
            keep="Cancel"
            onConfirm={() => void resolveSwitch("fresh")}
            onClose={() => setAsking(null)}
          >
            <p>
              This clears this device. The other account’s backup stays safe.
            </p>
          </ConfirmDialog>
        )}
      </div>
    );
  }

  const codeStep = pendingVerification || (mode === "reset" && resetCodeSent);
  return (
    <div className={`account account-out${codeStep ? " account-code" : ""}`}>
      <section className="cloth account-welcome">
        <ClothMark />
        <div>
          <p className="account-welcome-title">Your journal, on every device</p>
          <p className="cloth-soft">
            An account backs up what you write. Everything else works without
            one.
          </p>
        </div>
      </section>

      <div className="account-form">
        <div className="account-form-head">
          <h1>{title}</h1>
          {!codeStep && <ThemeSwitch label="Appearance" />}
        </div>
        {message}

        {!codeStep && mode !== "reset" && (
          <>
            <button
              type="button"
              className="btn secondary account-wide"
              onClick={() => void google()}
              disabled={busy}
            >
              <GoogleMark />
              Continue with Google
            </button>
            <div className="or-divider">or use your email</div>
          </>
        )}

        <form
          className="account-fields"
          onSubmit={pendingVerification ? submitCode : submit}
        >
          {codeStep ? (
            <>
              <p className="soft account-lead">
                {pendingVerification
                  ? "We sent a code to "
                  : "If it has an account, we sent a code to "}
                <strong>{email}</strong>.{" "}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setPendingVerification(false);
                    setResetCodeSent(false);
                    setOtp("");
                    setError(null);
                    setNotice(null);
                  }}
                >
                  Change email
                </button>
              </p>
              <CodeInput value={otp} onChange={setOtp} />
            </>
          ) : (
            <label className="field" htmlFor="account-email">
              <span className="field-label">Email</span>
              <input
                id="account-email"
                className="field-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </label>
          )}

          {!pendingVerification && (mode !== "reset" || resetCodeSent) && (
            <div className="field">
              <label className="field-label" htmlFor="account-password">
                {mode === "reset" ? "New password" : "Password"}
              </label>
              <div className="password-box">
                <input
                  id="account-password"
                  className="field-input"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  minLength={
                    mode === "signin" ? undefined : MIN_PASSWORD_LENGTH
                  }
                  aria-describedby={
                    mode === "signin" ? undefined : "account-password-note"
                  }
                  required
                />
                <button
                  type="button"
                  className="password-show"
                  aria-pressed={showPassword}
                  aria-label="Show password"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {mode === "signin" ? (
                <button
                  type="button"
                  className="link-btn account-forgot"
                  onClick={() => switchMode("reset")}
                >
                  Forgot your password?
                </button>
              ) : (
                <p className="field-note" id="account-password-note">
                  At least {MIN_PASSWORD_LENGTH} characters
                </p>
              )}
            </div>
          )}

          {mode === "reset" && !resetCodeSent && (
            <p className="soft account-lead">
              We’ll email you a code to set a new one.
            </p>
          )}
          {problem}
          <button className="btn account-wide" type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : pendingVerification
                ? "Confirm and sign in"
                : mode === "signup"
                  ? "Create account"
                  : mode === "signin"
                    ? "Sign in"
                    : resetCodeSent
                      ? "Save and sign in"
                      : "Email me a code"}
          </button>
        </form>

        <div className="account-switch soft">
          {codeStep && (
            <p>
              No email? Check your spam folder, or{" "}
              <button
                type="button"
                className="link-btn"
                disabled={busy}
                onClick={resendCode}
              >
                send a new code
              </button>
              .
            </p>
          )}
          {mode === "signin" && !pendingVerification ? (
            <p>
              New here?{" "}
              <button
                type="button"
                className="link-btn"
                onClick={() => switchMode("signup")}
              >
                Create an account
              </button>
            </p>
          ) : (
            <p>
              {mode === "reset" ? "Remembered it?" : "Already have an account?"}{" "}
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
          )}
        </div>

        {!codeStep && <DeviceNote />}
      </div>
    </div>
  );
}

function DeviceNote() {
  return (
    <p className="account-note">
      We anonymously count days the app is opened. Your writing stays on this
      device unless you sign in to back it up.
    </p>
  );
}

/** Light or night. Lives here rather than as a floating button on every page. */
function ThemeSwitch({
  label,
  onChoose,
}: {
  label: string;
  onChoose?: (t: Theme) => void;
}) {
  const [theme, setThemeState] = useState<Theme>(getTheme);
  const choose = (t: Theme) => {
    setTheme(t);
    setThemeState(t);
    onChoose?.(t);
  };
  return (
    <fieldset className="segments" aria-label={label}>
      {(["light", "dark"] as const).map((t) => (
        <label key={t}>
          <input
            type="radio"
            name="appearance"
            checked={theme === t}
            onChange={() => choose(t)}
          />
          <span>{t === "light" ? "Light" : "Night"}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Signed in, it is one of the settings. */
function Appearance() {
  const [theme, setThemeState] = useState<Theme>(getTheme);
  return (
    <SettingRow
      icon={theme === "light" ? <SunIcon /> : <MoonIcon />}
      title="Appearance"
    >
      <ThemeSwitch label="Appearance" onChoose={setThemeState} />
    </SettingRow>
  );
}
