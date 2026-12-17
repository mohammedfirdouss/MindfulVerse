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
import {
  FlatList,
  Pressable,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { fonts, radius, space, useTheme } from "../../theme";
import { Sheet, Text } from "../../ui";

export type ContentsTarget =
  | { kind: "intro"; surah: number }
  | { kind: "verse"; surah: number; verse: number };

const SURAH_ROW = 44;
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
  const { height } = useWindowDimensions();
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
    paddingHorizontal: 10,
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
            style={{
              color: colors.inkSoft,
              fontFamily: fonts.readSemiBold,
              fontSize: 14,
              marginBottom: 6,
            }}
          >
            Surahs
          </Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Name or number"
            placeholderTextColor={colors.inkFaint}
            accessibilityLabel="Find a surah by name or number"
            autoCorrect={false}
            autoCapitalize="none"
            style={{
              backgroundColor: colors.cotton,
              borderColor: colors.lineStrong,
              borderRadius: radius.md,
              borderWidth: 1,
              color: colors.ink,
              fontFamily: fonts.read,
              fontSize: 16,
              marginBottom: 6,
              minHeight: 44,
              paddingHorizontal: 10,
              paddingVertical: 8,
            }}
          />
          <FlatList
            style={{ height: listHeight }}
            data={shownSurahs}
            keyExtractor={(s) => String(s.number)}
            initialScrollIndex={query ? undefined : startIndex}
            getItemLayout={(_, index) => ({
              index,
              length: SURAH_ROW,
              offset: SURAH_ROW * index,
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
                    height: SURAH_ROW,
                    paddingVertical: 0,
                  })}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      color: selected ? colors.indigoDeep : colors.ink,
                      fontFamily: selected ? fonts.readSemiBold : fonts.read,
                      fontSize: 15,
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
            style={{
              color: colors.inkSoft,
              fontFamily: fonts.readSemiBold,
              fontSize: 14,
              marginBottom: 6,
              minHeight: 44 + 6 + 20,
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
                  <Text style={{ fontFamily: fonts.read, fontSize: 15 }}>
                    Introduction
                  </Text>
                ) : (
                  <>
                    <Text
                      style={{ fontFamily: fonts.readSemiBold, fontSize: 15 }}
                    >
                      {passageRange(item.passage)}
                    </Text>
                    {item.passage.theme ? (
                      <Text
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
