import type { ReflectionView } from "@mindfulverse/core/reflectionView";
import { View } from "react-native";
import type { ViewProps } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Text } from "../../ui";

/** A reflection: the feelings, then the words as they were written. */
export function ReflectionText({ view }: { view: ReflectionView }) {
  const { colors } = useTheme();
  const label = {
    color: colors.indigo,
    fontFamily: fonts.readSemiBold,
    fontSize: 15,
    lineHeight: 22,
  };
  return (
    <>
      {view.feelings.length > 0 ? (
        <Text
          accessibilityLabel={`How it made you feel: ${view.feelings.join(", ")}`}
          style={label}
        >
          {view.feelings.join(", ")}
        </Text>
      ) : null}
      {view.words.map((w) => (
        <View key={w.key}>
          {w.label ? <Text style={label}>{w.label}</Text> : null}
          <Text
            selectable
            style={{ fontFamily: fonts.text, fontSize: 17, lineHeight: 28 }}
          >
            {w.text}
          </Text>
        </View>
      ))}
    </>
  );
}

/** One reflection under a thin line, in the journal and on the Tadabbur page. */
export function ReflectionCard({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          borderTopColor: colors.line,
          borderTopWidth: 1,
          gap: space.sm,
          paddingBottom: space.sm,
          paddingTop: 12,
        },
        style,
      ]}
    />
  );
}
