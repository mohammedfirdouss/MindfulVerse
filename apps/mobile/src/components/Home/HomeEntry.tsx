// One row of Home's section list (web .home-entry): title, description,
// chevron.
import type { Href } from "expo-router";
import { View } from "react-native";

import { fonts, useTheme } from "../../theme";
import { LinkPressable, Text } from "../../ui";
import { ChevronIcon } from "../../ui/icons";

export function HomeEntry({
  title,
  desc,
  href,
}: {
  title: string;
  desc: string;
  href: Href;
}) {
  const { colors } = useTheme();
  return (
    <LinkPressable
      href={href}
      accessibilityLabel={`${title}. ${desc}`}
      style={({ pressed }) => ({
        alignItems: "center",
        flexDirection: "row",
        gap: 14,
        opacity: pressed ? 0.6 : 1,
        paddingVertical: 12,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: colors.indigoDeep,
            fontFamily: fonts.readSemiBold,
            fontSize: 17.5,
            lineHeight: 24,
          }}
        >
          {title}
        </Text>
        <Text
          variant="soft"
          style={{ fontSize: 15, lineHeight: 21, marginTop: 1 }}
        >
          {desc}
        </Text>
      </View>
      <ChevronIcon color={colors.indigo} />
    </LinkPressable>
  );
}
