// A fold-out row: a tappable heading that shows or hides what sits under it.
// Used for the introduction's sections and the surah in brief, so a reader in
// a hurry opens only the part they want.
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { tickSelection } from "../../platform/haptics";
import { fonts, space, useTheme } from "../../theme";
import { Text } from "../../ui";

export function Fold({
  title,
  detail,
  muted,
  hint,
  bare,
  children,
}: {
  title: string;
  /** A short line under the title, such as a verse range. */
  detail?: string;
  /** Show the title in the faint colour (an untitled passage). */
  muted?: boolean;
  hint?: string;
  /** No rule above: for a fold that is the first thing in its card. */
  bare?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderTopColor: colors.line, borderTopWidth: bare ? 0 : 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={hint}
        onPress={() => {
          tickSelection();
          setOpen((o) => !o);
        }}
        style={({ pressed }) => ({
          alignItems: "center",
          flexDirection: "row",
          gap: space.sm,
          minHeight: 48,
          opacity: pressed ? 0.7 : 1,
          paddingVertical: space.sm,
        })}
      >
        <View style={{ flex: 1, gap: 2 }}>
          {detail ? (
            <Text variant="muted" style={{ fontSize: 14, lineHeight: 20 }}>
              {detail}
            </Text>
          ) : null}
          <Text
            style={{
              color: muted ? colors.inkFaint : colors.indigoDeep,
              fontFamily: muted ? fonts.read : fonts.readSemiBold,
              fontSize: 16.5,
              lineHeight: 23,
            }}
          >
            {title}
          </Text>
        </View>
        <Svg
          width={18}
          height={18}
          viewBox="0 0 24 24"
          style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}
        >
          <Path
            d="M6 9 L12 15 L18 9"
            fill="none"
            stroke={colors.inkSoft}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Pressable>
      {open ? (
        <View style={{ gap: space.sm + 2, paddingBottom: space.md }}>
          {children}
        </View>
      ) : null}
    </View>
  );
}
