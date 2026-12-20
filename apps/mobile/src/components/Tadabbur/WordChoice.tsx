import { Pressable, View } from "react-native";

import { tickSelection } from "../../platform/haptics";
import { fonts, useTheme } from "../../theme";
import { Text } from "../../ui";

/** Feeling words to choose from, wrapping like a sentence. */
export const wordChoices = {
  columnGap: 20,
  flexDirection: "row",
  flexWrap: "wrap",
} as const;

/** One word to choose; the chosen one has a strong line under it. */
export function WordChoice({
  word,
  on,
  off = false,
  onPress,
}: {
  word: string;
  on: boolean;
  /** Can't be chosen right now. */
  off?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, selected: on }}
      disabled={off}
      onPress={() => {
        tickSelection();
        onPress();
      }}
      style={({ pressed }) => ({
        justifyContent: "center",
        minHeight: 44,
        minWidth: 44,
        opacity: off ? 0.45 : pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{
          borderBottomColor: on ? colors.indigo : colors.line,
          borderBottomWidth: 2,
          paddingBottom: 3,
        }}
      >
        {/* One weight for both, so choosing never moves the other words. */}
        <Text
          style={{
            color: on ? colors.indigoDeep : colors.inkSoft,
            fontFamily: fonts.readMedium,
            fontSize: 16.5,
            lineHeight: 23,
          }}
        >
          {word}
        </Text>
      </View>
    </Pressable>
  );
}
