import { wordRanges } from "@mindfulverse/core/recitation";
import { markShared } from "@mindfulverse/core/similar";
import { Text as RNText } from "react-native";

import { useTheme } from "../../theme";

/** Web's RecitedArabic: the Arabic exactly as it is, with the word being
 *  recited in its own span so it can be lit. Goes inside an ArabicText. */
export function RecitedWords({
  arabic,
  words,
}: {
  arabic: string;
  words: readonly number[];
}) {
  const { colors } = useTheme();
  return markShared(arabic, wordRanges(words)).map((part, i) =>
    part.shared ? (
      <RNText
        // runs never reorder, so the index is a stable key
        // oxlint-disable-next-line react/no-array-index-key
        key={i}
        // Not a second, dead link for TalkBack (see ReadingParagraph).
        role="none"
        style={{ color: colors.indigo, textDecorationLine: "underline" }}
      >
        {part.text}
      </RNText>
    ) : (
      part.text
    )
  );
}
