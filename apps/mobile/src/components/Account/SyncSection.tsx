import {
  resolveOwnerMismatch,
  statusLabel,
  syncNow,
} from "@mindfulverse/core/sync/engine";
import type { SyncStatus } from "@mindfulverse/core/sync/engine";
import { NETWORK_ERROR } from "@mindfulverse/core/sync/neonErrors";
// Who is signed in, with the backup status and "Sync now"
// (web: .account-plate). Then the switched-account standoff: this device's
// data was written under another account. Same copy as web's Account.tsx;
// its dialog becomes Alert.alert.
import { useState } from "react";
import { Alert, View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Button, Star, Text } from "../../ui";
import { FormError, Notice } from "./parts";

function confirmFresh(): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      "Start fresh?",
      "This clears the journal, progress and drafts on this device, and leaves its circles. What the other account backed up stays safe.",
      [
        { onPress: () => resolve(false), style: "cancel", text: "Cancel" },
        {
          onPress: () => resolve(true),
          style: "destructive",
          text: "Clear this device",
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    )
  );
}

export function AccountPlate({
  name,
  email,
  status,
}: {
  name: string | null;
  email: string;
  status: SyncStatus;
}) {
  const { colors } = useTheme();
  const shown = name || email;
  const label = statusLabel(status);
  const small = { fontSize: 14.5, lineHeight: 20 } as const;
  return (
    <View
      style={{
        alignItems: "center",
        columnGap: 12,
        flexDirection: "row",
        flexWrap: "wrap",
        rowGap: space.xs,
      }}
    >
      <View
        accessible
        accessibilityLabel={`Signed in as ${shown}${name ? `, ${email}` : ""}${label ? `. ${label}` : ""}`}
        style={{
          alignItems: "center",
          columnGap: 14,
          flexDirection: "row",
          flexGrow: 1,
          flexShrink: 1,
        }}
      >
        <Star
          label={[...shown][0]?.toLocaleUpperCase() ?? ""}
          size={72}
          tone="plain"
        />
        <View style={{ flexShrink: 1 }}>
          <Text
            style={{
              color: colors.indigoDeep,
              fontFamily: fonts.readSemiBold,
              fontSize: 20,
              lineHeight: 26,
            }}
          >
            {shown}
          </Text>
          {name ? (
            <Text variant="soft" style={small}>
              {email}
            </Text>
          ) : null}
          {label ? (
            <Text accessibilityLiveRegion="polite" variant="soft" style={small}>
              {label}
            </Text>
          ) : null}
        </View>
      </View>
      <Button
        title="Sync now"
        kind="ghost"
        disabled={status === "syncing"}
        busy={status === "syncing"}
        // syncNow never throws: failures land in the status line.
        onPress={() => void syncNow().catch(() => {})}
      />
    </View>
  );
}

export function SwitchedAccount({
  status,
  setNotice,
}: {
  status: SyncStatus;
  setNotice: (n: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resolveSwitch(choice: "merge" | "fresh") {
    if (choice === "fresh" && !(await confirmFresh())) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (!(await resolveOwnerMismatch(choice))) {
        setError(NETWORK_ERROR);
        return;
      }
      setNotice(
        choice === "merge"
          ? "Merged into your account."
          : "This device now shows this account’s backup."
      );
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (status !== "switched-account" && !error) {
    return null;
  }
  return (
    <>
      {status === "switched-account" ? (
        <Notice>
          <Text variant="soft">
            This device has entries from another account. Nothing syncs until
            you choose.
          </Text>
          <View
            style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}
          >
            <Button
              kind="ghost"
              title="Merge them"
              disabled={busy}
              busy={busy}
              onPress={() => void resolveSwitch("merge")}
            />
            <Button
              title="Start fresh"
              kind="ghost"
              disabled={busy}
              onPress={() => void resolveSwitch("fresh")}
              accessibilityHint="Asks for confirmation, then clears this device and leaves its circles"
            />
          </View>
        </Notice>
      ) : null}
      <FormError message={error} />
    </>
  );
}
