import { listenFromLabel } from "@mindfulverse/core/recitation";
import type { Ayah } from "@mindfulverse/core/types";
import { memo } from "react";
import { View } from "react-native";

import { useShareVerse } from "../../share";
import { space, useTheme } from "../../theme";
import { ArabicText, Star, Text } from "../../ui";
import { ActionLink, tallLink } from "./ActionLink";
import { commentaryLabel, coveringFor } from "./commentary";
import type { TafsirIndex } from "./commentary";
import { RecitedWords } from "./RecitedWords";

/** Translation view row (web VerseBlock): its number in a star and a thin
 *  line, the Arabic, the translation, then Commentary / Share. Memoised: a
 *  FlatList re-render only repaints rows whose props changed (size, flash,
 *  tafsir index). */
export const VerseRow = memo(
  ({
    ayah,
    scale,
    index,
    flash,
    onCommentary,
    reciting = null,
    onListen,
    onArabicLayout,
  }: {
    ayah: Ayah;
    scale: number;
    index: TafsirIndex | null;
    flash: boolean;
    onCommentary: (a: Ayah) => void;
    /** The words being recited, when this verse is. */
    reciting?: readonly number[] | null;
    onListen?: (ayah: number) => void;
    /** Where the Arabic sits in the row, so recitation can follow its words. */
    onArabicLayout?: (verseKey: string, top: number, bottom: number) => void;
  }) => {
    const { colors } = useTheme();
    const share = useShareVerse();
    const covering = coveringFor(index, ayah);
    return (
      <View
        accessibilityLabel={`Verse ${ayah.ayah}`}
        style={{
          backgroundColor:
            flash || reciting ? colors.indigoWash : "transparent",
          marginHorizontal: -space.sm,
          paddingHorizontal: space.sm,
          paddingVertical: space.lg,
        }}
      >
        <View
          style={{
            alignItems: "center",
            flexDirection: "row",
            gap: 12,
            marginBottom: 12,
          }}
        >
          <Star label={ayah.ayah} size={42} tone="plain" />
          <View style={{ backgroundColor: colors.line, flex: 1, height: 1 }} />
        </View>
        <ArabicText
          scale={scale}
          style={{ marginBottom: 14, marginTop: 4 }}
          onLayout={(e) => {
            const { height, y } = e.nativeEvent.layout;
            onArabicLayout?.(ayah.verseKey, y, y + height);
          }}
        >
          {reciting ? (
            <RecitedWords arabic={ayah.arabic} words={reciting} />
          ) : (
            ayah.arabic
          )}
        </ArabicText>
        <Text variant="translation" scale={scale}>
          {ayah.translation}
        </Text>
        <View
          style={{
            columnGap: space.lg,
            flexDirection: "row",
            flexWrap: "wrap",
            marginTop: 2,
          }}
        >
          <ActionLink
            hitSlop={0}
            style={tallLink}
            title={commentaryLabel(index, ayah)}
            accessibilityLabel={
              covering === null
                ? undefined
                : `${commentaryLabel(index, ayah)}, verse ${ayah.verseKey}`
            }
            disabled={covering === null}
            onPress={() => onCommentary(ayah)}
          />
          <ActionLink
            hitSlop={0}
            style={tallLink}
            title={share.label ?? "Share"}
            accessibilityLabel={`Share verse ${ayah.verseKey}`}
            onPress={() => void share.share(ayah)}
          />
          {onListen ? (
            <ActionLink
              hitSlop={0}
              style={tallLink}
              title="Listen"
              accessibilityLabel={listenFromLabel(ayah.verseKey)}
              onPress={() => onListen(ayah.ayah)}
            />
          ) : null}
        </View>
      </View>
    );
  }
);
