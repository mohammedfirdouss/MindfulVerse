// Web's .segments: one outlined strip of choices, the chosen one filled.
import { Pressable, View } from "react-native";

import { fonts, useTheme } from "../theme";
import { Text } from "./Text";

export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Names the group for screen readers. */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{
        alignSelf: "flex-start",
        backgroundColor: colors.cottonRaised,
        borderColor: colors.lineStrong,
        borderRadius: 4,
        borderWidth: 1,
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 2,
        padding: 2,
      }}
    >
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => ({
              alignItems: "center",
              backgroundColor: selected
                ? colors.indigo
                : pressed
                  ? colors.indigoWash
                  : "transparent",
              borderRadius: 3,
              justifyContent: "center",
              minHeight: 44,
              paddingHorizontal: 12,
            })}
          >
            <Text
              style={{
                color: selected ? colors.cottonRaised : colors.inkSoft,
                fontFamily: selected ? fonts.readMedium : fonts.read,
                fontSize: 15,
                lineHeight: 20,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
