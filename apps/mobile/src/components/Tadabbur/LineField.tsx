import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { TextInput, View } from "react-native";
import type {
  TextInputInstance,
  TextInputProps,
  ViewStyle,
} from "react-native";

import { fonts, space, useTheme } from "../../theme";

/** A text box drawn as a line under the words. It grows as they do. */
export function LineField({
  icon,
  inputRef,
  minHeight = 52,
  multiline = false,
  onFocusInput,
  style,
  ...rest
}: Omit<TextInputProps, "onBlur" | "onFocus" | "style"> & {
  /** Drawn before the words, such as a search glass. */
  icon?: ReactNode;
  inputRef?: { current: TextInputInstance | null };
  minHeight?: number;
  /** Lets the screen scroll the focused input above the keyboard. */
  onFocusInput?: (input: TextInputInstance) => void;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const own = useRef<TextInputInstance | null>(null);
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        {
          alignItems: "center",
          borderBottomColor: focused ? colors.indigo : colors.lineStrong,
          borderBottomWidth: 1,
          flexDirection: "row",
          gap: 10,
        },
        style,
      ]}
    >
      {icon}
      <TextInput
        placeholderTextColor={colors.inkFaint}
        selectionColor={colors.indigo}
        textAlignVertical={multiline ? "top" : "center"}
        {...rest}
        ref={(el) => {
          own.current = el;
          if (inputRef) {
            inputRef.current = el;
          }
        }}
        multiline={multiline}
        onBlur={() => setFocused(false)}
        onFocus={() => {
          setFocused(true);
          if (own.current) {
            onFocusInput?.(own.current);
          }
        }}
        style={{
          color: colors.ink,
          flex: 1,
          fontFamily: fonts.read,
          fontSize: 17,
          lineHeight: multiline ? 26 : undefined,
          minHeight,
          minWidth: 0,
          paddingBottom: space.sm + 4,
          paddingHorizontal: 0,
          paddingTop: space.sm + 4,
        }}
      />
    </View>
  );
}
