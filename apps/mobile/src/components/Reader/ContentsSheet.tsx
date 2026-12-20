// Port of apps/web/src/components/ContentsSheet.tsx: surahs on the left, the
// chosen surah's sections on the right (its introduction, then its titled
// passages). Choosing a section goes there. Two columns side by side, each
// scrolling on its own, as on web.
import type { Passage } from "@mindfulverse/core/circlePortion";
import { contentsSections, filterSurahs } from "@mindfulverse/core/contents";
import { PASSAGE_CREDIT } from "@mindfulverse/core/surahInBrief";
import { passageRange } from "@mindfulverse/core/surahReflection";
import type { SurahMeta, Theme } from "@mindfulverse/core/types";
import { useMemo, useState } from "react";
import { FlatList, Pressable, useWindowDimensions, View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Sheet, Text } from "../../ui";
import { LineInput } from "./LineInput";

export type ContentsTarget =
  | { kind: "intro"; surah: number }
  | { kind: "verse"; surah: number; verse: number };

const SURAH_ROW = 44;
// Two narrow columns: larger text than this would break inside words.
const MAX_TEXT_SCALE = 1.6;
const NAME_LINE = 20;
// Rows shown above the current surah when the sheet opens.
const ROWS_ABOVE = 3;

type SectionRow = { kind: "intro" } | { kind: "passage"; passage: Passage };

export function ContentsSheet({
  surahs,
  themes,
  current,
  onGo,
  onClose,
}: {
  surahs: SurahMeta[];
  themes: Theme[];
  current: number;
  onGo: (target: ContentsTarget) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { fontScale, height } = useWindowDimensions();
  const scale = Math.min(fontScale, MAX_TEXT_SCALE);
  // At larger text a long name takes a second line, and every row makes room.
  const nameLines = scale > 1.1 ? 2 : 1;
  const rowHeight = Math.max(
    SURAH_ROW,
    Math.ceil(NAME_LINE * nameLines * scale) + 8
  );
  const [chosen, setChosen] = useState(current);
  const [query, setQuery] = useState("");

  const shownSurahs = useMemo(
    () => filterSurahs(surahs, query),
    [surahs, query]
  );
  const surah = surahs.find((s) => s.number === chosen);
  const rows = useMemo<SectionRow[]>(
    () =>
      surah
        ? [
            { kind: "intro" },
            ...contentsSections(themes, surah).map((p): SectionRow => ({
              kind: "passage",
              passage: p,
            })),
          ]
        : [],
    [themes, surah]
  );

  // Open with the current surah in view (only for the full, unfiltered list).
  const [startIndex] = useState(() =>
    Math.max(0, surahs.findIndex((s) => s.number === current) - ROWS_ABOVE)
  );
  // Leave room for the sheet header, column headings and credit on small phones.
  const listHeight = Math.min(height * 0.52, height - 300, 460);

  const itemStyle = (pressed: boolean, selected = false) => ({
    backgroundColor: selected || pressed ? colors.indigoWash : "transparent",
    borderRadius: 6,
    justifyContent: "center" as const,
    minHeight: SURAH_ROW,
    paddingHorizontal: 6,
    paddingVertical: 8,
  });

  return (
    <Sheet label="Go to a surah or passage" title="Contents" onClose={onClose}>
      <View
        style={{
          flexDirection: "row",
          gap: space.sm,
          paddingHorizontal: space.lg,
          paddingTop: space.md,
        }}
      >
        <View style={{ flex: 1.1, minWidth: 0 }}>
          <Text
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            style={{
              color: colors.inkSoft,
              fontFamily: fonts.readSemiBold,
              fontSize: 14,
              marginBottom: 6,
            }}
          >
            Surahs
          </Text>
          <LineInput
            value={query}
            onChangeText={setQuery}
            placeholder="Name or number"
            accessibilityLabel="Find a surah by name or number"
            autoCorrect={false}
            autoCapitalize="none"
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            boxStyle={{ marginBottom: 6 }}
            style={{ fontSize: 16 }}
          />
          <FlatList
            style={{ height: listHeight }}
            data={shownSurahs}
            keyExtractor={(s) => String(s.number)}
            initialScrollIndex={query ? undefined : startIndex}
            getItemLayout={(_, index) => ({
              index,
              length: rowHeight,
              offset: rowHeight * index,
            })}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text variant="muted" style={{ padding: 10 }}>
                No surah by that name.
              </Text>
            }
            renderItem={({ item }) => {
              const selected = item.number === chosen;
              return (
                <Pressable
                  onPress={() => setChosen(item.number)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => ({
                    ...itemStyle(pressed, selected),
                    height: rowHeight,
                    paddingVertical: 0,
                  })}
                >
                  <Text
                    maxFontSizeMultiplier={MAX_TEXT_SCALE}
                    numberOfLines={nameLines}
                    style={{
                      color: selected ? colors.indigoDeep : colors.ink,
                      fontFamily: selected ? fonts.readSemiBold : fonts.read,
                      fontSize: 15,
                      lineHeight: NAME_LINE,
                    }}
                  >
                    {`${item.number}. ${item.name}`}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
        <View
          style={{
            borderLeftColor: colors.line,
            borderLeftWidth: 1,
            flex: 1,
            minWidth: 0,
            paddingLeft: space.sm,
          }}
        >
          <Text
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            style={{
              color: colors.inkSoft,
              fontFamily: fonts.readSemiBold,
              fontSize: 14,
              marginBottom: 6,
              minHeight: 48 + 6 + 28,
            }}
          >
            {surah ? `Sections of ${surah.name}` : "Sections"}
          </Text>
          <FlatList
            key={chosen}
            style={{ height: listHeight }}
            keyboardShouldPersistTaps="handled"
            data={rows}
            keyExtractor={(r) =>
              r.kind === "intro" ? "intro" : `${r.passage.from}-${r.passage.to}`
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (!surah) {
                    return;
                  }
                  onGo(
                    item.kind === "intro"
                      ? { kind: "intro", surah: surah.number }
                      : {
                          kind: "verse",
                          surah: surah.number,
                          verse: item.passage.from,
                        }
                  );
                }}
                style={({ pressed }) => itemStyle(pressed)}
              >
                {item.kind === "intro" ? (
                  <Text
                    maxFontSizeMultiplier={MAX_TEXT_SCALE}
                    style={{ fontFamily: fonts.read, fontSize: 15 }}
                  >
                    Introduction
                  </Text>
                ) : (
                  <>
                    <Text
                      maxFontSizeMultiplier={MAX_TEXT_SCALE}
                      style={{ fontFamily: fonts.readSemiBold, fontSize: 15 }}
                    >
                      {passageRange(item.passage)}
                    </Text>
                    {item.passage.theme ? (
                      <Text
                        maxFontSizeMultiplier={MAX_TEXT_SCALE}
                        style={{
                          color: colors.inkSoft,
                          fontFamily: fonts.read,
                          fontSize: 13,
                          lineHeight: 18,
                        }}
                      >
                        {item.passage.theme}
                      </Text>
                    ) : null}
                  </>
                )}
              </Pressable>
            )}
          />
        </View>
      </View>
      <Text
        variant="muted"
        style={{
          fontSize: 13,
          lineHeight: 18,
          paddingHorizontal: space.lg,
          paddingTop: space.sm,
        }}
      >
        {PASSAGE_CREDIT}
      </Text>
    </Sheet>
  );
}
