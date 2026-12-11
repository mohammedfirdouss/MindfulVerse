import { RECITATION_CREDIT, recitalLine } from "@mindfulverse/core/recitation";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius, space, useTheme } from "../../theme";
import { Button, Text } from "../../ui";
import type { Recitation } from "./useRecitation";

/** Port of web RecitationDock: "Listen" at the foot of the screen wherever
 *  you are in the surah, then the player while it recites, with whose
 *  recitation it is. Only its controls take touches. */
export function RecitationDock({
  recitation,
  onListen,
}: {
  recitation: Recitation;
  onListen: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { state } = recitation;
  const panel = {
    backgroundColor: colors.cottonRaised,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    borderWidth: 1,
  };
  const note =
    state.status === "offline" || state.status === "failed"
      ? recitalLine(state)
      : "";
  let body: React.ReactNode;
  if ("ayah" in state) {
    const playing = state.status === "playing" || state.status === "loading";
    body = (
      <View
        accessibilityLabel="Recitation"
        style={[panel, { gap: 6, padding: space.md, paddingBottom: 10 }]}
      >
        <View
          style={{ alignItems: "center", flexDirection: "row", gap: space.sm }}
        >
          <Text
            style={{ color: colors.indigoDeep, flex: 1, fontWeight: "500" }}
          >
            {recitalLine(state)}
          </Text>
          <Button
            title={playing ? "Pause" : "Resume"}
            accessibilityLabel={
              playing ? "Pause recitation" : "Resume recitation"
            }
            onPress={() => (playing ? recitation.pause() : recitation.resume())}
          />
          <Button
            title="Stop"
            kind="secondary"
            accessibilityLabel="Stop recitation"
            onPress={() => recitation.stop()}
          />
        </View>
        <Text variant="muted" style={{ fontSize: 12.5, lineHeight: 17 }}>
          {RECITATION_CREDIT}
        </Text>
      </View>
    );
  } else {
    body = (
      <View
        pointerEvents="box-none"
        style={{
          alignItems: "flex-end",
          flexDirection: "row",
          gap: space.sm,
          justifyContent: "flex-end",
        }}
      >
        <Button
          title="Listen"
          accessibilityLabel="Listen to the recitation from the verse in view"
          onPress={onListen}
          style={{ borderRadius: 999, paddingHorizontal: 22 }}
        />
      </View>
    );
  }
  return (
    <View
      pointerEvents="box-none"
      style={{
        bottom: insets.bottom + space.md,
        left: space.lg,
        position: "absolute",
        right: space.lg,
      }}
    >
      {/* Always there, so a screen reader hears the message when it comes. */}
      <View
        accessibilityLiveRegion="polite"
        pointerEvents="box-none"
        style={{ alignItems: "flex-end", marginBottom: note ? space.sm : 0 }}
      >
        {note ? (
          <Text style={[panel, { fontSize: 15, lineHeight: 21, padding: 10 }]}>
            {note}
          </Text>
        ) : null}
      </View>
      {body}
    </View>
  );
}
