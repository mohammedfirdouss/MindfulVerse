// A choice as underlined words.
import { Pressable, View } from "react-native";

import { fonts, useTheme } from "../theme";
import { Text } from "./Text";

export function UnderlineTabs<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  /** Names the group for screen readers. */
  label: string;
  /** With a `note`, the words are larger and the note sits under them. */
  options: readonly { value: T; label: string; note?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{
        borderBottomColor: colors.lineStrong,
        borderBottomWidth: 1,
        flexDirection: "row",
        // At the largest text sizes a long name gets its own line instead of
        // breaking mid-word.
        flexWrap: "wrap",
      }}
    >
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={
              o.note ? `${o.label}, ${o.note.toLowerCase()}` : o.label
            }
            onPress={() => onChange(o.value)}
            style={({ pressed }) => ({
              alignItems: o.note ? "flex-start" : "center",
              borderBottomColor: selected ? colors.indigo : "transparent",
              borderBottomWidth: o.note ? 3 : 2,
              flexGrow: 1,
              flexBasis: o.note ? 0 : "auto",
              flexShrink: 1,
              justifyContent: "center",
              marginBottom: -1,
              minHeight: 44,
              opacity: pressed ? 0.7 : 1,
              paddingBottom: o.note ? 12 : 6,
              paddingLeft: o.note ? 0 : 8,
              paddingRight: 8,
              paddingTop: o.note ? 0 : 6,
            })}
          >
            <Text
              style={{
                color: selected ? colors.indigoDeep : colors.inkFaint,
                fontFamily: o.note ? fonts.readSemiBold : fonts.readMedium,
                fontSize: o.note ? 20 : 16,
                lineHeight: o.note ? 26 : 22,
              }}
            >
              {o.label}
            </Text>
            {o.note ? (
              <Text
                style={{
                  color: selected ? colors.inkSoft : colors.inkFaint,
                  fontSize: 14.5,
                  lineHeight: 20,
                }}
              >
                {o.note}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
