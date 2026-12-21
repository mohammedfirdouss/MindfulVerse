import {
  RECITERS,
  recitalLine,
  recitationCredit,
  reciterById,
} from "@mindfulverse/core/recitation";
import { useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fonts, radius, space, useTheme } from "../../theme";
import { Button, CartoucheButton, Sheet, Text } from "../../ui";
import type { Recitation } from "./useRecitation";

/** The bar grows with the text size only this far, to leave room to read. */
const MAX_TEXT_SCALE = 1.6;

const wrapRow = {
  alignItems: "center",
  columnGap: space.md,
  flexDirection: "row",
  flexWrap: "wrap",
} as const;

/** The bar under the verses: "Listen" wherever you are in the surah, then the
 *  player while it recites, with whose recitation it is and a choice of
 *  reciter. It sits below the list, so it never covers a verse. */
export function RecitationDock({
  recitation,
  onListen,
}: {
  recitation: Recitation;
  onListen: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(fontScale, MAX_TEXT_SCALE);
  const [choosing, setChoosing] = useState(false);
  const { state } = recitation;
  const active = "ayah" in state;
  const playing = state.status === "playing" || state.status === "loading";
  const note = active ? "" : recitalLine(state);
  const short = reciterById(recitation.reciter)?.short ?? "";

  const reciterName = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Reciter: ${short}. Change reciter`}
      onPress={() => setChoosing(true)}
      style={({ pressed }) => ({
        justifyContent: "center",
        minHeight: 44,
        minWidth: 44,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        maxFontSizeMultiplier={MAX_TEXT_SCALE}
        style={{
          color: colors.indigo,
          fontFamily: fonts.readMedium,
          fontSize: 16,
          lineHeight: 22,
        }}
      >
        {short}
      </Text>
    </Pressable>
  );

  return (
    <View
      style={{
        backgroundColor: colors.cottonRaised,
        borderTopColor: colors.line,
        borderTopWidth: 1,
        paddingBottom: insets.bottom + space.sm,
        paddingHorizontal: space.lg,
        paddingTop: 10,
      }}
    >
      {/* Always there, so a screen reader hears the message when it comes. */}
      <View accessibilityLiveRegion="polite">
        {note ? (
          <Text
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            style={{ fontSize: 15, lineHeight: 21, paddingBottom: space.sm }}
          >
            {note}
          </Text>
        ) : null}
      </View>
      {active ? (
        <View accessibilityLabel="Recitation">
          <View style={wrapRow}>
            <Text
              maxFontSizeMultiplier={MAX_TEXT_SCALE}
              style={{
                color: colors.indigoDeep,
                flexBasis: 100 * scale,
                flexGrow: 1,
                flexShrink: 1,
                fontFamily: fonts.readMedium,
                lineHeight: 24,
              }}
            >
              {recitalLine(state)}
            </Text>
            <View style={wrapRow}>
              <Button
                title="Stop"
                kind="ghost"
                accessibilityLabel="Stop recitation"
                onPress={() => recitation.stop()}
              />
              <CartoucheButton
                title={playing ? "Pause" : "Resume"}
                accessibilityLabel={
                  playing ? "Pause recitation" : "Resume recitation"
                }
                onPress={() =>
                  playing ? recitation.pause() : recitation.resume()
                }
              />
            </View>
          </View>
          <View style={[wrapRow, { marginTop: space.sm }]}>
            {reciterName}
            <Text
              variant="muted"
              maxFontSizeMultiplier={MAX_TEXT_SCALE}
              style={{
                flexBasis: 150 * scale,
                flexGrow: 1,
                flexShrink: 1,
                fontSize: 12.5,
                lineHeight: 17,
              }}
            >
              {recitationCredit(recitation.reciter)}
            </Text>
          </View>
        </View>
      ) : (
        <View style={[wrapRow, { justifyContent: "space-between" }]}>
          {reciterName}
          <CartoucheButton
            title="Listen"
            accessibilityLabel="Listen to the recitation from the verse in view"
            onPress={onListen}
          />
        </View>
      )}
      {choosing ? (
        <Sheet
          label="Choose a reciter"
          title="Reciter"
          scroll
          onClose={() => setChoosing(false)}
        >
          <View style={{ gap: space.xs }}>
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
                    justifyContent: "center",
                    marginHorizontal: -space.sm,
                    minHeight: 48,
                    paddingHorizontal: space.sm,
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
