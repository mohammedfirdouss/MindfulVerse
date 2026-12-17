import {
  resolveOwnerMismatch,
  statusLabel,
  syncNow,
} from "@mindfulverse/core/sync/engine";
import type { SyncStatus } from "@mindfulverse/core/sync/engine";
import { NETWORK_ERROR } from "@mindfulverse/core/sync/neonErrors";
// Who is signed in, on dyed cloth, with the backup status and "Sync now"
// (web: .account-plate). Then the switched-account standoff: this device's
// data was written under another account. Same copy as web's Account.tsx;
// its dialog becomes Alert.alert.
import { useState } from "react";
import { Alert, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { fonts, space, useTheme } from "../../theme";
import { AdireCloth, Button, Text, useOnCloth } from "../../ui";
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

/** The first letter of the name in a cotton diamond. */
function Initial({ letter }: { letter: string }) {
  const { colors, scheme } = useTheme();
  const size = 44;
  const h = size / 2;
  return (
    <View
      style={{
        alignItems: "center",
        height: size,
        justifyContent: "center",
        width: size,
      }}
    >
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Path
          d={`M${h} 1 L${size - 1} ${h} L${h} ${size - 1} L1 ${h}Z`}
          fill={scheme === "dark" ? colors.indigo : colors.cottonRaised}
        />
      </Svg>
      <Text
        style={{
          color: scheme === "dark" ? colors.cotton : colors.indigoDeep,
          fontFamily: fonts.readSemiBold,
          fontSize: 16,
          lineHeight: 20,
        }}
      >
        {letter}
      </Text>
    </View>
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
  const cloth = useOnCloth();
  const shown = name || email;
  const label = statusLabel(status);
  return (
    <AdireCloth
      style={{
        alignItems: "center",
        columnGap: 12,
        flexDirection: "row",
        flexWrap: "wrap",
        paddingHorizontal: 14,
        paddingVertical: 12,
        rowGap: 10,
      }}
    >
      <View
        accessible
        accessibilityLabel={`Signed in as ${shown}${name ? `, ${email}` : ""}`}
        style={{
          alignItems: "center",
          columnGap: 12,
          flexBasis: 200,
          flexDirection: "row",
          flexGrow: 1,
          flexShrink: 1,
          minWidth: 0,
        }}
      >
        <Initial letter={[...shown][0]?.toLocaleUpperCase() ?? ""} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={{
              color: cloth.strong,
              fontFamily: fonts.readSemiBold,
              fontSize: 17,
              lineHeight: 22,
            }}
          >
            {shown}
          </Text>
          {name ? (
            <Text style={{ color: cloth.soft, fontSize: 14.5, lineHeight: 20 }}>
              {email}
            </Text>
          ) : null}
          {label ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: cloth.soft, fontSize: 14.5, lineHeight: 20 }}
            >
              {label}
            </Text>
          ) : null}
        </View>
      </View>
      <Button
        title="Sync now"
        kind="clothQuiet"
        disabled={status === "syncing"}
        busy={status === "syncing"}
        // syncNow never throws: failures land in the status line.
        onPress={() => void syncNow().catch(() => {})}
      />
    </AdireCloth>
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
              title="Merge them"
              disabled={busy}
              busy={busy}
              onPress={() => void resolveSwitch("merge")}
            />
            <Button
              title="Start fresh"
              kind="secondary"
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
