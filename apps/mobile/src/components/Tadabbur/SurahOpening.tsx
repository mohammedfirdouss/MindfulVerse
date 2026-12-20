// The surah's opening on the Tadabbur page: its names, with pale stars at
// both edges where there is room beside the words, never behind them.
import {
  arabicSurahName,
  revelationPlace,
} from "@mindfulverse/core/surahNames";
import { useState } from "react";
import { View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { ArabicText, StarPattern, Text, useBleedWidth } from "../../ui";

const PITCH = 65;
const ROWS = 2;
const MAX_COLUMNS = 4;
const WORD_GAP = 8;
const INNER_OPACITY = 0.6;

export function SurahOpening({
  surah,
  name,
}: {
  surah: number;
  name?: string;
}) {
  const { colors } = useTheme();
  const { width, onLayout } = useBleedWidth();
  const [wordsWidth, setWordsWidth] = useState<number | null>(null);
  const arabic = arabicSurahName(surah);
  const place = revelationPlace(surah);
  const side = wordsWidth === null ? 0 : (width - wordsWidth) / 2 - WORD_GAP;
  const columns = Math.max(0, Math.min(MAX_COLUMNS, Math.floor(side / PITCH)));
  // Strongest at the edge of the page.
  const fade = (fromEdge: number) =>
    columns > 1 ? 1 - ((1 - INNER_OPACITY) * fromEdge) / (columns - 1) : 1;
  return (
    <View
      onLayout={onLayout}
      style={{
        alignItems: "center",
        flexDirection: "row",
        justifyContent: "space-between",
        marginHorizontal: -space.lg,
        minHeight: PITCH * ROWS,
      }}
    >
      <View>
        {columns > 0 ? (
          <StarPattern
            columns={columns}
            rows={ROWS}
            pitch={PITCH}
            opacity={(column) => fade(column)}
          />
        ) : null}
      </View>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={[name, place].filter(Boolean).join(", ")}
        onLayout={(e) => setWordsWidth(e.nativeEvent.layout.width)}
        style={{ alignItems: "center", maxWidth: width - space.lg * 2 }}
      >
        {arabic ? (
          <ArabicText
            style={{ fontSize: 38, lineHeight: 65, textAlign: "center" }}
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
          style={{
            color: colors.inkSoft,
            fontSize: 14.5,
            lineHeight: 21,
            textAlign: "center",
          }}
        >
          {`Surah ${surah}${place ? `, ${place}` : ""}`}
        </Text>
      </View>
      <View>
        {columns > 0 ? (
          <StarPattern
            columns={columns}
            rows={ROWS}
            pitch={PITCH}
            opacity={(column) => fade(columns - 1 - column)}
          />
        ) : null}
      </View>
    </View>
  );
}
