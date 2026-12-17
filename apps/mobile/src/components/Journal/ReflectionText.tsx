import type { ReflectionView } from "@mindfulverse/core/reflectionView";
import { View } from "react-native";
import type { ViewProps } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Card, Text } from "../../ui";

/** A reflection: feelings as tags, then the words as they were written. */
export function ReflectionText({ view }: { view: ReflectionView }) {
  const { colors } = useTheme();
  return (
    <>
      {view.feelings.length > 0 ? (
        <View
          accessible
          accessibilityLabel={`How it made you feel: ${view.feelings.join(", ")}`}
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
        >
          {view.feelings.map((f) => (
            <View
              key={f}
              style={{
                borderColor: colors.lineStrong,
                borderRadius: 999,
                borderWidth: 1,
                paddingHorizontal: 10,
                paddingVertical: 2,
              }}
            >
              <Text
                style={{ color: colors.indigo, fontSize: 14, lineHeight: 20 }}
              >
                {f}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {view.words.map((w) => (
        <View key={w.key}>
          {w.label ? (
            <Text
              style={{
                color: colors.indigo,
                fontFamily: fonts.readSemiBold,
                fontSize: 14.5,
                lineHeight: 22,
              }}
            >
              {w.label}
            </Text>
          ) : null}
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

/** One reflection, in the journal and on the Tadabbur page. */
export function ReflectionCard({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return (
    <Card
      {...rest}
      style={[
        {
          backgroundColor: colors.cottonRaised,
          borderColor: colors.line,
          borderWidth: 1,
          gap: 12,
          paddingBottom: space.sm,
        },
        style,
      ]}
    />
  );
}
