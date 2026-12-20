// Choose a circle's surah: the /tadabbur picker's search and rows, in a sheet,
// returning the choice instead of navigating.
import { filterSurahs } from "@mindfulverse/core/contents";
import { surahMarks } from "@mindfulverse/core/progress";
import type { SurahMeta } from "@mindfulverse/core/types";
import { useMemo, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Sheet, Star, surahTone, Text } from "../../ui";
import { withMark } from "../Home/leadModel";
import { IndexDivider } from "../Reader/IndexRows";

export function SurahPicker({
  surahs,
  selected,
  onPick,
  onClose,
}: {
  surahs: SurahMeta[];
  selected: number | null;
  onPick: (surah: SurahMeta) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [marks] = useState(surahMarks);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => filterSurahs(surahs, query), [surahs, query]);

  return (
    <Sheet label="Choose a surah" title="Choose a surah" onClose={onClose}>
      <View style={{ paddingBottom: space.sm, paddingHorizontal: space.lg }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Find a surah by name or number"
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel="Find a surah by name or number"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={{
            borderBottomColor: colors.lineStrong,
            borderBottomWidth: 1,
            color: colors.ink,
            fontFamily: fonts.read,
            fontSize: 17,
            minHeight: 48,
            paddingVertical: 12,
          }}
        />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(s) => String(s.number)}
        initialNumToRender={12}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ItemSeparatorComponent={IndexDivider}
        contentContainerStyle={{
          paddingBottom: space.lg,
          paddingHorizontal: space.lg,
        }}
        ListEmptyComponent={<Text variant="muted">No surah matches that.</Text>}
        renderItem={({ item }) => {
          const chosen = item.number === selected;
          const mark = marks.get(item.number);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              accessibilityLabel={withMark(
                `Surah ${item.number}, ${item.name}, ${item.ayahCount} verses`,
                mark
              )}
              onPress={() => onPick(item)}
              style={({ pressed }) => ({
                alignItems: "center",
                flexDirection: "row",
                gap: 14,
                minHeight: 56,
                opacity: pressed ? 0.6 : 1,
                paddingVertical: 10,
              })}
            >
              <Star
                label={item.number}
                selected={chosen}
                size={44}
                tone={surahTone(mark)}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{
                    fontFamily: fonts.readSemiBold,
                    fontSize: 17.5,
                    lineHeight: 24,
                  }}
                >
                  {item.name}
                </Text>
                <Text variant="muted" style={{ fontSize: 14, lineHeight: 20 }}>
                  {`${item.ayahCount} verses`}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}
