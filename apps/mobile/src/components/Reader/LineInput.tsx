import { TextInput, View } from "react-native";
import type { TextInputProps, ViewStyle } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { SearchIcon } from "../Search/SearchIcon";

/** A text box drawn as a line under the words. */
export function LineInput({
  search = false,
  boxStyle,
  style,
  ...rest
}: TextInputProps & {
  /** Puts a magnifier before the words. */
  search?: boolean;
  boxStyle?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          alignItems: "center",
          borderBottomColor: colors.lineStrong,
          borderBottomWidth: 1,
          flexDirection: "row",
          gap: space.sm,
        },
        boxStyle,
      ]}
    >
      {search ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <SearchIcon color={colors.inkFaint} size={20} />
        </View>
      ) : null}
      <TextInput
        placeholderTextColor={colors.inkFaint}
        {...rest}
        style={[
          {
            color: colors.ink,
            flex: 1,
            fontFamily: fonts.read,
            fontSize: 17,
            minHeight: 48,
            minWidth: 0,
            paddingHorizontal: 0,
            paddingVertical: 10,
          },
          style,
        ]}
      />
    </View>
  );
}
