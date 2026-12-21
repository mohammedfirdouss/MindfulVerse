import {
  arabicSurahName,
  revelationPlace,
} from "@mindfulverse/core/surahNames";
import { View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { ArabicText, Text } from "../../ui";

/** The surah's opening: its Arabic name, then the English name, place of
 *  revelation and length. */
export function TitlePlate({
  surah,
  name,
  ayahCount,
}: {
  surah: number;
  name?: string;
  ayahCount?: number;
}) {
  const { colors } = useTheme();
  const arabic = arabicSurahName(surah);
  const place = revelationPlace(surah);
  const details = [place, ayahCount ? `${ayahCount} verses` : null]
    .filter(Boolean)
    .join(", ");
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={[name, details].filter(Boolean).join(", ")}
      style={{ alignItems: "center", paddingVertical: space.sm }}
    >
      {arabic ? (
        <ArabicText
          style={{ fontSize: 42, lineHeight: 72, textAlign: "center" }}
        >
          {arabic}
        </ArabicText>
      ) : null}
      {name ? (
        <Text
          style={{
            color: colors.indigoDeep,
            fontFamily: fonts.readSemiBold,
            fontSize: 21,
            lineHeight: 27,
            textAlign: "center",
          }}
        >
          {name}
        </Text>
      ) : null}
      <Text
        variant="muted"
        style={{
          fontSize: 14.5,
          lineHeight: 21,
          marginTop: 2,
          textAlign: "center",
        }}
      >
        {`Surah ${surah}${details ? `, ${details}` : ""}`}
      </Text>
    </View>
  );
}
