import { Pressable } from "react-native";
import type { PressableProps } from "react-native";

import { fonts, useTheme } from "../../theme";
import { Text } from "../../ui";

/** Makes a link a full touch target by itself, for rows that wrap. */
export const tallLink = {
  alignSelf: "flex-start",
  justifyContent: "center",
  minHeight: 44,
} as const;

/** Web's `.commentary-open`: a bare indigo text action under a verse. */
export function ActionLink({
  title,
  disabled,
  ...rest
}: Omit<PressableProps, "children"> & { title: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={10}
      {...rest}
    >
      {({ pressed }) => (
        <Text
          style={{
            color: disabled ? colors.inkFaint : colors.indigo,
            fontFamily: fonts.read,
            fontSize: 16,
            lineHeight: 24,
            textDecorationLine: pressed && !disabled ? "underline" : "none",
          }}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}
