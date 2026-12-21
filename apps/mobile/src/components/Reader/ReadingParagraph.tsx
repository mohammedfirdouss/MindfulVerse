import { toArabicDigits } from "@mindfulverse/core/divisions";
import type { Ayah } from "@mindfulverse/core/types";
import { Fragment, memo } from "react";
import { Text as RNText } from "react-native";

import { type as typeScale, useTheme } from "../../theme";
import { ArabicText } from "../../ui";
import type { ReadingChunk } from "./chunks";
import { RecitedWords } from "./RecitedWords";

/** Reading view: one paragraph of flowing Arabic (web ReadingText's
 *  `.reading-text`), each ayah closed by its Arabic-Indic number. Tapping a
 *  verse selects it. Nested <Text> spans keep it one shaped paragraph; no
 *  letterSpacing anywhere. `activeAyah` is the selected/flashed verse, if it
 *  falls in this paragraph, so only that row re-renders.
 *
 *  TalkBack: React Native makes each run of text in a pressable span a link,
 *  read by its text (Android ignores a label there). A nested run becomes a
 *  second link that does nothing, hence role="none" on the number. */
export const ReadingParagraph = memo(
  ({
    chunk,
    scale,
    activeAyah,
    reciting = null,
    onSelect,
  }: {
    chunk: ReadingChunk;
    scale: number;
    activeAyah: number | null;
    /** The verse being recited, if it is in this paragraph, and its words. */
    reciting?: { ayah: number; words: readonly number[] } | null;
    onSelect: (a: Ayah) => void;
  }) => {
    const { colors } = useTheme();
    return (
      <ArabicText
        scale={scale}
        accessibilityHint="Tap a verse to see its translation and commentary"
        style={{
          // Not justified: that only widens the spaces between words.
          lineHeight: typeScale.arabic.fontSize * 2.15 * scale,
          // Room for Hafs glyphs that overhang their advance at line ends.
          paddingHorizontal: 4,
        }}
      >
        {chunk.ayahs.map((a) => (
          <Fragment key={a.verseKey}>
            <RNText
              onPress={() => onSelect(a)}
              suppressHighlighting
              style={
                a.ayah === activeAyah || a.ayah === reciting?.ayah
                  ? { backgroundColor: colors.indigoWash }
                  : undefined
              }
            >
              {a.ayah === reciting?.ayah ? (
                <RecitedWords arabic={a.arabic} words={reciting.words} />
              ) : (
                a.arabic
              )}
              {/* no-break space keeps the number on the verse's last line (web: nowrap) */}
              {" "}
              <RNText role="none" style={{ color: colors.indigo }}>
                {toArabicDigits(a.ayah)}
              </RNText>
            </RNText>
            {/* Outside the verse: inside, TalkBack would stop on it as a blank link. */}
            {a.ayah === chunk.last ? "" : " "}
          </Fragment>
        ))}
      </ArabicText>
    );
  }
);
