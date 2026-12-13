// Signed-out state of /account, the same steps and words as web's Account.tsx:
// Google, sign in, create an account, set a new password, and the emailed codes.
import { track } from "@mindfulverse/core/analytics";
import { openAuthSessionAsync } from "expo-web-browser";
import { useEffect, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { View } from "react-native";

import {
  confirmEmail,
  finishGoogleSignIn,
  GOOGLE_RETURN_URL,
  GOOGLE_UNFINISHED,
  resetPassword,
  sendCode,
  signIn,
  signUp,
  startGoogleSignIn,
} from "../../session";
import type { SignInOutcome } from "../../session";
import { space } from "../../theme";
import { Button, Text } from "../../ui";
import {
  MIN_PASSWORD_LENGTH,
  normalizeOtp,
  validateEmail,
  validateOtp,
  validatePassword,
} from "./logic";
import {
  CodeBoxes,
  Field,
  FormError,
  GoogleMark,
  LinkButton,
  OrDivider,
} from "./parts";

export type AuthMode = "signin" | "signup" | "reset";

function LinkRow({
  text,
  title,
  disabled,
  onPress,
}: {
  text?: string;
  title: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <View
      style={{
        alignItems: "center",
        flexDirection: "row",
        flexWrap: "wrap",
        gap: space.xs,
        justifyContent: "center",
      }}
    >
      {text ? <Text variant="soft">{text}</Text> : null}
      <LinkButton title={title} disabled={disabled} onPress={onPress} />
    </View>
  );
}

function CodeField({
  label,
  value,
  onChange,
  onSubmit,
  last,
  editable,
}: {
  label: string;
  value: string;
  onChange: (code: string) => void;
  onSubmit: () => void;
  last: boolean;
  editable: boolean;
}) {
  return (
    <CodeBoxes
      label={label}
      value={value}
      onChangeText={(t) => onChange(normalizeOtp(t))}
      returnKeyType={last ? "go" : "next"}
      onSubmitEditing={onSubmit}
      editable={editable}
    />
  );
}

export function AuthForm({
  mode,
  onModeChange,
  onSignedIn,
  setNotice,
}: {
  mode: AuthMode;
  onModeChange: (m: AuthMode) => void;
  /** Runs web's post-auth sequence (refresh, syncNow, notice). */
  onSignedIn: () => Promise<void>;
  setNotice: (n: string | null) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyWith, setBusyWith] = useState<"form" | "google" | null>(null);
  const busy = busyWith !== null;
  const passwordRef = useRef<TextInputInstance>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const address = email.trim();
  const isNewPassword = mode !== "signin";
  const asksForPassword = mode !== "reset" || resetCodeSent;

  async function send(
    step: () => Promise<string | null>,
    via: "form" | "google" = "form"
  ) {
    if (busy) {
      return;
    }
    setError(null);
    setBusyWith(via);
    try {
      const problem = await step();
      if (problem) {
        setNotice(null);
        setError(problem);
      }
    } finally {
      if (mounted.current) {
        setBusyWith(null);
      }
    }
  }

  async function finish(type: "account_signin" | "account_signup") {
    track({ method: "password", type });
    switchMode("signin");
    await onSignedIn();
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
      await finish(type);
    }
    return null;
  }

  function submit() {
    const invalid =
      validateEmail(email) ??
      (mode === "reset" && resetCodeSent ? validateOtp(otp) : null) ??
      (asksForPassword ? validatePassword(password, isNewPassword) : null);
    if (invalid) {
      setError(invalid);
      return;
    }
    void send(async () => {
      if (mode === "signup") {
        return await settle(await signUp(address, password), "account_signup");
      }
      if (mode === "signin") {
        return await settle(await signIn(address, password), "account_signin");
      }
      if (resetCodeSent) {
        return await settle(
          await resetPassword(address, otp, password),
          "account_signin"
        );
      }
      const problem = await sendCode(address, "forget-password");
      if (!problem) {
        setResetCodeSent(true);
        setNotice(
          "If that email has an account, we’ve sent it a 6-digit code."
        );
      }
      return problem;
    });
  }

  function google() {
    track({ method: "google", type: "account_signin" });
    void send(async () => {
      const started = await startGoogleSignIn();
      if ("problem" in started) {
        return started.problem;
      }
      const back = await openAuthSessionAsync(
        started.url,
        GOOGLE_RETURN_URL
      ).catch(() => null);
      if (!back) {
        return GOOGLE_UNFINISHED;
      }
      if (back.type !== "success") {
        return null;
      }
      const problem = await finishGoogleSignIn(back.url);
      if (!problem) {
        switchMode("signin");
        await onSignedIn();
      }
      return problem;
    }, "google");
  }

  function submitCode() {
    const invalid = validateOtp(otp);
    if (invalid) {
      setError(invalid);
      return;
    }
    void send(async () => {
      const problem = await confirmEmail(address, otp);
      if (!problem) {
        await finish("account_signup");
      }
      return problem;
    });
  }

  function resendCode() {
    void send(async () => {
      const problem = await sendCode(
        address,
        pendingVerification ? "email-verification" : "forget-password"
      );
      if (!problem) {
        setOtp("");
        setNotice("We’ve sent a new code. Use the latest one.");
      }
      return problem;
    });
  }

  function switchMode(next: AuthMode) {
    onModeChange(next);
    setPendingVerification(false);
    setResetCodeSent(false);
    setPassword("");
    setOtp("");
    setError(null);
    setNotice(null);
  }

  if (pendingVerification) {
    return (
      <View style={{ gap: space.md }}>
        <Text variant="soft">
          Enter the 6-digit code we emailed to {address}.
        </Text>
        <CodeField
          label="Verification code"
          value={otp}
          onChange={setOtp}
          onSubmit={submitCode}
          last
          editable={!busy}
        />
        <FormError message={error} />
        <Button
          title={busy ? "Verifying…" : "Verify & sign in"}
          busy={busy}
          onPress={submitCode}
          accessibilityLabel="Verify and sign in"
        />
        <View>
          <LinkRow
            title="Send a new code"
            disabled={busy}
            onPress={resendCode}
          />
          <LinkRow
            title="Use a different email"
            disabled={busy}
            onPress={() => {
              setPendingVerification(false);
              setOtp("");
              setError(null);
              setNotice(null);
            }}
          />
          <LinkRow
            text="No code? You may already have an account."
            title="Sign in"
            disabled={busy}
            onPress={() => switchMode("signin")}
          />
        </View>
      </View>
    );
  }

  const submitTitle = {
    reset: resetCodeSent ? "Save and sign in" : "Email me a code",
    signin: "Sign in",
    signup: "Create account",
  }[mode];

  return (
    <View style={{ gap: space.md }}>
      {mode === "reset" ? null : (
        <>
          <Button
            title="Continue with Google"
            kind="secondary"
            icon={<GoogleMark />}
            busy={busyWith === "google"}
            disabled={busy}
            onPress={google}
          />
          <OrDivider>or use your email</OrDivider>
        </>
      )}
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType={mode === "signup" ? "username" : "emailAddress"}
        placeholder="you@example.com"
        returnKeyType={asksForPassword ? "next" : "go"}
        submitBehavior="submit"
        onSubmitEditing={() =>
          asksForPassword ? passwordRef.current?.focus() : submit()
        }
        editable={!busy}
      />
      {mode === "reset" && resetCodeSent ? (
        <CodeField
          label="Code from the email"
          value={otp}
          onChange={setOtp}
          onSubmit={() => passwordRef.current?.focus()}
          last={false}
          editable={!busy}
        />
      ) : null}
      {asksForPassword ? (
        <Field
          ref={passwordRef}
          label={mode === "reset" ? "New password" : "Password"}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={isNewPassword ? "new-password" : "current-password"}
          textContentType={isNewPassword ? "newPassword" : "password"}
          placeholder={
            isNewPassword ? `At least ${MIN_PASSWORD_LENGTH} characters` : ""
          }
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={!busy}
        />
      ) : null}
      <FormError message={error} />
      <Button
        title={busyWith === "form" ? "Please wait…" : submitTitle}
        busy={busyWith === "form"}
        disabled={busy}
        onPress={submit}
      />
      <View>
        {mode === "signin" ? (
          <>
            <LinkRow
              title="Forgot your password?"
              disabled={busy}
              onPress={() => switchMode("reset")}
            />
            <LinkRow
              text="New here?"
              title="Create an account"
              disabled={busy}
              onPress={() => switchMode("signup")}
            />
          </>
        ) : (
          <>
            {resetCodeSent ? (
              <LinkRow
                text="No email?"
                title="Send a new code"
                disabled={busy}
                onPress={resendCode}
              />
            ) : null}
            <LinkRow
              text={
                mode === "signup"
                  ? "Already have an account?"
                  : "Remembered it?"
              }
              title="Sign in"
              disabled={busy}
              onPress={() => switchMode("signin")}
            />
          </>
        )}
      </View>
    </View>
  );
}
