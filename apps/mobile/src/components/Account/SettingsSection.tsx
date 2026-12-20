import { SITE_ORIGIN } from "@mindfulverse/core/shareText";
import Constants from "expo-constants";
import { router } from "expo-router";
// Appearance (light, night or follow the phone) and the rows that open
// somewhere: export, feedback, privacy. Shown signed in or out; web keeps
// the same rows on its Account page.
import { useState } from "react";
import type { ReactNode } from "react";
import { Linking } from "react-native";

import { useTheme } from "../../theme";
import type { ThemePref } from "../../theme";
import { SettingGroup, SettingRow, UnderlineTabs } from "../../ui";
import {
  ExportIcon,
  MailIcon,
  MoonIcon,
  ShieldIcon,
  SunIcon,
} from "../../ui/icons";
import { FEEDBACK_EMAIL, feedbackMailto } from "./logic";
import { Small } from "./parts";

const OPTIONS: { value: ThemePref; label: string }[] = [
  { label: "Light", value: "light" },
  { label: "Night", value: "dark" },
  { label: "Match phone", value: "system" },
];

function ThemeChoice() {
  const { pref, setPref } = useTheme();
  return (
    <UnderlineTabs
      label="Appearance"
      options={OPTIONS}
      value={pref}
      onChange={setPref}
    />
  );
}

function AppearanceRow() {
  const { scheme } = useTheme();
  return (
    <SettingRow
      icon={scheme === "dark" ? MoonIcon : SunIcon}
      title="Appearance"
      wideControl
    >
      <ThemeChoice />
    </SettingRow>
  );
}

/** Appearance, export (signed in only), feedback and privacy, then the
 *  version. */
export function MoreRows({
  children,
  feedbackSubject,
  withExport,
}: {
  /** A row above Appearance. */
  children?: ReactNode;
  feedbackSubject: string;
  withExport: boolean;
}) {
  const [mailFailed, setMailFailed] = useState(false);
  const version = Constants.expoConfig?.version;
  return (
    <>
      <SettingGroup>
        {children}
        <AppearanceRow />
        {withExport ? (
          <SettingRow
            icon={ExportIcon}
            rule={false}
            title="Export your journal"
            note="Share it as plain text"
            hint="Opens your journal"
            onPress={() => router.navigate("/journal")}
          />
        ) : null}
        <SettingRow
          icon={MailIcon}
          rule={withExport}
          title="Send feedback"
          hint="Opens your email app"
          onPress={() =>
            void Linking.openURL(feedbackMailto(feedbackSubject)).catch(() =>
              setMailFailed(true)
            )
          }
        />
        <SettingRow
          icon={ShieldIcon}
          title="Privacy"
          hint="Opens the privacy policy in your browser"
          onPress={() =>
            void Linking.openURL(`${SITE_ORIGIN}/privacy`).catch(() => {})
          }
        />
        <SettingRow
          icon={ShieldIcon}
          title="Terms of use"
          hint="Opens the terms of use in your browser"
          onPress={() =>
            void Linking.openURL(`${SITE_ORIGIN}/terms`).catch(() => {})
          }
        />
      </SettingGroup>
      {mailFailed ? (
        <Small>No email app found. Write to {FEEDBACK_EMAIL}.</Small>
      ) : null}
      <Small>
        We anonymously count days the app is opened. If you joined a circle, its
        code is sent too. Your writing stays on this device unless you sign in
        to back it up.
        {version ? ` MindfulVerse ${version}.` : ""}
      </Small>
    </>
  );
}
