// One part of Home: a thin line above it and space around it.
import { View } from "react-native";
import type { ViewProps } from "react-native";

import { space, useTheme } from "../../theme";

export function HomeSection({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          borderTopColor: colors.line,
          borderTopWidth: 1,
          marginTop: space.xs,
          paddingTop: 20,
        },
        style,
      ]}
    />
  );
}

/** The thin line between rows in a list. */
export function Hairline() {
  const { colors } = useTheme();
  return <View style={{ backgroundColor: colors.line, height: 1 }} />;
}

/** Lines word buttons up with the text above: they have 5dp at each side. */
export const WORD_INSET = -5;
