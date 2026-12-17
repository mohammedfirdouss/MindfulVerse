import {
  RECITERS,
  recitalLine,
  recitationCredit,
  reciterById,
} from "@mindfulverse/core/recitation";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fonts, radius, space, useTheme } from "../../theme";
import { Button, Sheet, Text } from "../../ui";
import type { Recitation } from "./useRecitation";

/** Port of web RecitationDock: "Listen" at the foot of the screen wherever
 *  you are in the surah, then the player while it recites, with whose
 *  recitation it is and a choice of reciter. Only its controls take
 *  touches. */
export function RecitationDock({
  recitation,
  onListen,
  onHeight,
}: {
  recitation: Recitation;
  onListen: () => void;
  /** Space the dock takes from the foot of the screen, so the reader can
   *  keep the recited verse clear of it. */
  onHeight?: (height: number) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [choosing, setChoosing] = useState(false);
  const { state } = recitation;
  const active = "ayah" in state;
  const panel = {
    backgroundColor: colors.cottonRaised,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    borderWidth: 1,
  };
  const note = active ? "" : recitalLine(state);
  const short = reciterById(recitation.reciter)?.short ?? "";

  const reciterChip = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Reciter: ${short}. Change reciter`}
      onPress={() => setChoosing(true)}
      style={({ pressed }) => [
        panel,
        {
          backgroundColor: pressed ? colors.indigoWash : colors.cottonRaised,
          borderRadius: 999,
          justifyContent: "center",
          minHeight: 44,
          paddingHorizontal: 14,
        },
      ]}
    >
      <Text style={{ color: colors.indigoDeep, fontSize: 15 }}>{short}</Text>
    </Pressable>
  );

  let body: React.ReactNode;
  if (active) {
    const playing = state.status === "playing" || state.status === "loading";
    body = (
      <View
        accessibilityLabel="Recitation"
        style={[panel, { gap: 8, padding: space.md, paddingBottom: 10 }]}
      >
        <View
          style={{ alignItems: "center", flexDirection: "row", gap: space.sm }}
        >
          <Text
            style={{
              color: colors.indigoDeep,
              flex: 1,
              fontFamily: fonts.readMedium,
            }}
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
        <View
          style={{ alignItems: "center", flexDirection: "row", gap: space.sm }}
        >
          {reciterChip}
          <Text
            variant="muted"
            style={{ flex: 1, fontSize: 12.5, lineHeight: 17 }}
          >
            {recitationCredit(recitation.reciter)}
          </Text>
        </View>
      </View>
    );
  } else {
    body = (
      <View
        pointerEvents="box-none"
        style={{
          alignItems: "center",
          flexDirection: "row",
          gap: space.sm,
          justifyContent: "flex-end",
        }}
      >
        {reciterChip}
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
      onLayout={(e) =>
        onHeight?.(e.nativeEvent.layout.height + insets.bottom + space.md)
      }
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
      {choosing ? (
        <Sheet
          label="Choose a reciter"
          title="Reciter"
          onClose={() => setChoosing(false)}
        >
          <View style={{ gap: space.xs, paddingBottom: space.md }}>
            {RECITERS.map((r) => {
              const chosen = r.id === recitation.reciter;
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: chosen }}
                  onPress={() => {
                    setChoosing(false);
                    if (!chosen) {
                      recitation.choose(
                        r.id,
                        "ayah" in state ? state.ayah : null,
                        state.status === "paused"
                      );
                    }
                  }}
                  style={({ pressed }) => ({
                    backgroundColor:
                      chosen || pressed ? colors.indigoWash : "transparent",
                    borderRadius: radius.md,
                    minHeight: 48,
                    justifyContent: "center",
                    paddingHorizontal: space.md,
                    paddingVertical: 10,
                  })}
                >
                  <Text
                    style={{
                      color: chosen ? colors.indigoDeep : colors.ink,
                      fontFamily: chosen ? fonts.readSemiBold : fonts.read,
                    }}
                  >
                    {r.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Sheet>
      ) : null}
    </View>
  );
}
