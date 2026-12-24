// Pieces every commentary screen shares (Deeper look, Tadabbur, sessions), so
// they read and behave the same: an Ibn Kathir paragraph, and the message
// when a tafsir file can't be read.
import { isArabicParagraph } from "@mindfulverse/core/commentaryText";
import { COMMENTARY_OFFLINE } from "@mindfulverse/core/tafsirGroup";
import { View } from "react-native";

import { fonts, space, type as scale } from "../../theme";
import { Text } from "../../ui";
import type { TextVariant } from "../../ui/Text";
import { ActionLink, tallLink } from "./ActionLink";

// A quoted hadith sits inside English body text, so a little under
// as-Sa'di's reading size.
const QUOTE_SCALE = 0.9;

/** One paragraph of Ibn Kathir. A hadith or du'a he quotes in Arabic reads
 *  right to left, on the right; the English stays as it is. */
export function CommentaryParagraph({
  text,
  variant = "body",
}: {
  text: string;
  variant?: TextVariant;
}) {
  if (!isArabicParagraph(text)) {
    return (
      <Text selectable variant={variant}>
        {text}
      </Text>
    );
  }
  // Android takes the direction from the first strong letter, Arabic here;
  // iOS reads writingDirection. No mark is added, so a copy is the text.
  return (
    <Text
      selectable
      variant={variant}
      accessibilityLanguage="ar"
      style={{
        alignSelf: "stretch",
        fontFamily: fonts.arabicText,
        fontSize: scale.arabicProse.fontSize * QUOTE_SCALE,
        lineHeight: scale.arabicProse.lineHeight * QUOTE_SCALE,
        textAlign: "right",
        writingDirection: "rtl",
      }}
    >
      {text}
    </Text>
  );
}

/** A tafsir file that can't be read: the same words and a way to try again
 *  on every screen. */
export function CommentaryOffline({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ alignItems: "flex-start", gap: space.xs }}>
      <Text variant="muted">{COMMENTARY_OFFLINE}</Text>
      <ActionLink style={tallLink} title="Try again" onPress={onRetry} />
    </View>
  );
}
