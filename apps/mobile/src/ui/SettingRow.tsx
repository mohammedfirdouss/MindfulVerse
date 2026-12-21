// Web's .set-group and SettingRow: a short list of slim rows. A row opens
// somewhere (with a chevron) or holds its own control.
import type { ComponentType, ReactNode } from "react";
import { Pressable, View } from "react-native";

import { fonts, useTheme } from "../theme";
import { ChevronIcon } from "./icons";
import { Text } from "./Text";

/** Where a row's words start: the icon and the gap after it. */
export const SETTING_INDENT = 36;

export function SettingGroup({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ borderBottomColor: colors.line, borderBottomWidth: 1 }}>
      {children}
    </View>
  );
}

export function SettingRow({
  icon: Icon,
  title,
  note,
  onPress,
  hint,
  wideControl = false,
  rule = true,
  children,
}: {
  icon: ComponentType<{ color: string }>;
  title: string;
  note?: string;
  /** Makes the whole row a button that opens somewhere. */
  onPress?: () => void;
  hint?: string;
  /** For a control too wide to sit beside its label on a phone. */
  wideControl?: boolean;
  /** Off when the row above already ends in a line. */
  rule?: boolean;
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
    borderTopWidth: rule ? 1 : 0,
    columnGap: 14,
    flexDirection: "row" as const,
    minHeight: 54,
    paddingVertical: 8,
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
  if (wideControl) {
    return (
      <View
        style={[
          row,
          {
            alignItems: "stretch",
            flexDirection: "column",
            paddingBottom: 0,
            paddingTop: 14,
          },
        ]}
      >
        <View
          style={{ alignItems: "center", columnGap: 14, flexDirection: "row" }}
        >
          {body}
        </View>
        {children}
      </View>
    );
  }
  return (
    <View style={[row, { flexWrap: "wrap" }]}>
      {body}
      {children}
    </View>
  );
}
