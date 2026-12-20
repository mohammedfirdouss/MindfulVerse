import type { Ayah } from "@mindfulverse/core/types";
// "Go to a verse": every verse of the surah in a bottom sheet, so a long
// surah (286 ayahs) can be entered anywhere without paging through it.
// FlatList with equal-height memoized rows (getItemLayout), opened scrolled
// to the current verse.
import { memo, useCallback, useMemo } from "react";
import { FlatList, Pressable, useWindowDimensions, View } from "react-native";
import type { ListRenderItem } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Sheet, Star, Text } from "../../ui";

const ROW_HEIGHT = 60;
const LINE_HEIGHT = 28;

const Row = memo(
  ({
    ayah,
    current,
    height,
    onPick,
  }: {
    ayah: Ayah;
    current: boolean;
    height: number;
    onPick: (ayah: number) => void;
  }) => {
    const { colors } = useTheme();
    return (
      <Pressable
        onPress={() => onPick(ayah.ayah)}
        accessibilityRole="button"
        accessibilityLabel={`Verse ${ayah.ayah}: ${ayah.translation}`}
        accessibilityState={{ selected: current }}
        style={({ pressed }) => ({
          alignItems: "center",
          backgroundColor:
            current || pressed ? colors.indigoWash : "transparent",
          borderBottomColor: colors.line,
          borderBottomWidth: 1,
          flexDirection: "row",
          gap: space.md,
          height,
          paddingHorizontal: space.lg,
        })}
      >
        <Star label={ayah.ayah} selected={current} size={42} tone="plain" />
        <Text
          variant="soft"
          numberOfLines={1}
          style={{
            flex: 1,
            fontFamily: current ? fonts.readSemiBold : fonts.read,
            lineHeight: LINE_HEIGHT,
          }}
        >
          {ayah.translation}
        </Text>
      </Pressable>
    );
  }
);

const keyOf = (a: Ayah) => a.verseKey;

export function VersePicker({
  visible,
  ayahs,
  currentAyah,
  onPick,
  onClose,
}: {
  visible: boolean;
  ayahs: Ayah[];
  /** 1-based; the row to highlight and open at. */
  currentAyah: number;
  onPick: (ayah: number) => void;
  onClose: () => void;
}) {
  const { fontScale } = useWindowDimensions();
  const height = Math.max(ROW_HEIGHT, Math.ceil(LINE_HEIGHT * fontScale) + 16);
  const getItemLayout = useMemo(
    () => (_: ArrayLike<Ayah> | null | undefined, index: number) => ({
      index,
      length: height,
      offset: height * index,
    }),
    [height]
  );
  const renderItem = useCallback<ListRenderItem<Ayah>>(
    ({ item }) => (
      <Row
        ayah={item}
        current={item.ayah === currentAyah}
        height={height}
        onPick={onPick}
      />
    ),
    [currentAyah, height, onPick]
  );
  const initial = Math.max(0, Math.min(ayahs.length - 1, currentAyah - 3));
  return (
    <Sheet
      visible={visible}
      label="Go to a verse"
      title="Go to a verse"
      onClose={onClose}
    >
      {visible ? (
        <FlatList
          data={ayahs}
          keyExtractor={keyOf}
          renderItem={renderItem}
          getItemLayout={getItemLayout}
          initialScrollIndex={initial}
          initialNumToRender={14}
          windowSize={7}
          extraData={currentAyah}
          ListFooterComponent={<View style={{ height: space.sm }} />}
        />
      ) : null}
    </Sheet>
  );
}
