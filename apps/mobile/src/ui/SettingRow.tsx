// Web's .set-group and SettingRow: a short list of slim rows. A row opens
// somewhere (with a chevron) or holds its own control.
import type { ComponentType, ReactNode } from "react";
import { Pressable, View } from "react-native";

import { fonts, useTheme } from "../theme";
import { ChevronIcon } from "./icons";
import { Text } from "./Text";

export function SettingGroup({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.cottonRaised,
        borderColor: colors.line,
        borderRadius: 6,
        borderWidth: 1,
        overflow: "hidden",
      }}
    >
      {/* Every row has a rule above it; this hides the first one. */}
      <View style={{ marginTop: -1 }}>{children}</View>
    </View>
  );
}

export function SettingRow({
  icon: Icon,
  title,
  note,
  onPress,
  hint,
  children,
}: {
  icon: ComponentType<{ color: string }>;
  title: string;
  note?: string;
  /** Makes the whole row a button that opens somewhere. */
  onPress?: () => void;
  hint?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      <View importantForAccessibility="no-hide-descendants">
        <Icon color={colors.indigo} />
      </View>
      <View style={{ flexBasis: 84, flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
        <Text
          style={{ fontFamily: fonts.readMedium, fontSize: 16, lineHeight: 22 }}
        >
          {title}
        </Text>
        {note ? (
          <Text
            style={{ color: colors.inkSoft, fontSize: 14.5, lineHeight: 20 }}
          >
            {note}
          </Text>
        ) : null}
      </View>
    </>
  );
  const row = {
    alignItems: "center" as const,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    columnGap: 14,
    flexDirection: "row" as const,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 6,
    rowGap: 8,
  };
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={note ? `${title}, ${note}` : title}
        accessibilityHint={hint}
        onPress={onPress}
        style={({ pressed }) => [
          row,
          { backgroundColor: pressed ? colors.indigoWash : "transparent" },
        ]}
      >
        {body}
        <ChevronIcon color={colors.inkFaint} />
      </Pressable>
    );
  }
  return (
    <View style={[row, { flexWrap: "wrap" }]}>
      {body}
      {children}
    </View>
  );
}
