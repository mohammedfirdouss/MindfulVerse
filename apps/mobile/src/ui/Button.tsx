import type { ReactNode } from "react";
import { ActivityIndicator, Pressable } from "react-native";
import type { PressableProps, ViewStyle } from "react-native";

import { tapLight } from "../platform/haptics";
import { fonts, radius, useTheme } from "../theme";
import { Text } from "./Text";

type ButtonKind = "primary" | "secondary" | "ghost";

/** `ghost` is the usual one: plain words. A page's main action is a
 *  CartoucheButton. Primary buttons tap lightly on press. */
export function Button({
  title,
  kind = "primary",
  busy = false,
  icon,
  disabled,
  style,
  onPress,
  ...rest
}: Omit<PressableProps, "children" | "style"> & {
  title: string;
  kind?: ButtonKind;
  busy?: boolean;
  /** Drawn before the title, in place of the busy spinner. */
  icon?: ReactNode;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const filled = kind === "primary";
  // A disabled filled button becomes an empty outline: clearly off, no new colour
  // (half-strength indigo over cotton reads as a muddy violet).
  const off = !!disabled && !busy && filled;
  let fg = colors.indigo;
  if (off) {
    fg = colors.inkFaint;
  } else if (filled) {
    fg = colors.cottonRaised;
  }
  const ground = (pressed: boolean) => {
    if (off || !(filled || pressed) || kind === "ghost") {
      return "transparent";
    }
    if (filled) {
      return pressed ? colors.indigoDeep : colors.indigo;
    }
    return colors.indigoWash;
  };
  const edge = (pressed: boolean) => {
    if (off) {
      return colors.lineStrong;
    }
    if (kind === "ghost") {
      return "transparent";
    }
    return pressed && filled ? colors.indigoDeep : colors.indigo;
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: !!(disabled || busy) }}
      disabled={disabled || busy}
      {...rest}
      onPress={(e) => {
        if (filled) {
          tapLight();
        }
        onPress?.(e);
      }}
      style={({ pressed }) => [
        {
          alignItems: "center",
          backgroundColor: ground(pressed),
          borderColor: edge(pressed),
          borderRadius: radius.sm,
          borderWidth: 1,
          flexDirection: "row",
          gap: 8,
          justifyContent: "center",
          minHeight: 44,
          opacity: disabled && !off ? 0.5 : 1,
          paddingHorizontal: kind === "ghost" ? 4 : 16,
          paddingVertical: 8,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : icon}
      <Text
        style={{
          color: fg,
          fontFamily: fonts.read,
          fontSize: 15.5,
          lineHeight: 20,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
