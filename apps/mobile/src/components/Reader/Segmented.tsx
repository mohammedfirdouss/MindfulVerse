import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import type { TextStyle } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Text } from "../../ui";

export interface SegmentOption<K extends string> {
  key: K;
  label: string;
  accessibilityLabel?: string;
  labelStyle?: TextStyle;
}

/** A choice as underlined words. Unlike UnderlineTabs, each is as wide as its
 *  word and can be read out differently, and tools can share the line. */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  children,
}: {
  options: SegmentOption<K>[];
  value: K;
  onChange: (k: K) => void;
  accessibilityLabel: string;
  /** Tools at the far end of the line. */
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignItems: "flex-end",
        borderBottomColor: colors.lineStrong,
        borderBottomWidth: 1,
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
      }}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        style={{
          columnGap: space.lg,
          flexDirection: "row",
          flexShrink: 1,
          flexWrap: "wrap",
          marginBottom: -1,
        }}
      >
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, selected: on }}
              accessibilityLabel={o.accessibilityLabel ?? o.label}
              onPress={() => onChange(o.key)}
              style={({ pressed }) => ({
                alignItems: "center",
                borderBottomColor: on ? colors.indigo : "transparent",
                borderBottomWidth: 2.5,
                justifyContent: "center",
                minHeight: 46,
                minWidth: 44,
                opacity: pressed ? 0.7 : 1,
                paddingVertical: 6,
              })}
            >
              <Text
                style={[
                  {
                    color: on ? colors.indigoDeep : colors.inkFaint,
                    fontFamily: on ? fonts.readSemiBold : fonts.readMedium,
                    fontSize: 16.5,
                    lineHeight: 23,
                  },
                  o.labelStyle,
                ]}
              >
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {children}
    </View>
  );
}
