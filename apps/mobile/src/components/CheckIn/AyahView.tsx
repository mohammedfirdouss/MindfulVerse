import type { Ayah } from "@mindfulverse/core/types";
// A verse as the check-in shows it (web CheckIn.tsx AyahView): Arabic,
// translation, then "Surah name 2:255". `lead` sets the translation larger, for
// the verse of the day. The reference row can carry a trailing action.
import type { ReactNode } from "react";
import { View } from "react-native";

import { space } from "../../theme";
import { ArabicText, Text } from "../../ui";

export function AyahView({
  ayah,
  surahName,
  scale,
  lead = false,
  trailing,
}: {
  ayah: Ayah;
  surahName?: string;
  scale: number;
  lead?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <View style={{ gap: space.sm }}>
      <ArabicText scale={scale}>{ayah.arabic}</ArabicText>
      <Text
        variant="translation"
        scale={scale}
        style={
          lead ? { fontSize: 19.5 * scale, lineHeight: 30 * scale } : undefined
        }
      >
        {ayah.translation}
      </Text>
      <View
        style={{
          alignItems: "center",
          columnGap: space.md,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <Text variant="muted" style={{ fontSize: 14.5, lineHeight: 20 }}>
          {surahName ? `${surahName} ` : ""}
          {ayah.verseKey}
        </Text>
        {trailing}
      </View>
    </View>
  );
}
