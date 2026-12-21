import { ActivityIndicator, Pressable, View } from "react-native";
import type { PressableProps, ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { tapLight } from "../platform/haptics";
import { fonts, useTheme } from "../theme";
import { CARTOUCHE_END } from "./starGeometry";
import { Text } from "./Text";

/** Room above and below the shape, so it looks smaller than the area that
 *  takes the tap. */
const SPARE = 3;
/** 55% and 38%, as the last two digits of a hex colour. */
const EDGE_ALPHA = "8c";
const LINE_ALPHA = "61";

/** The shape behind the words: two drawn ends and a plain middle. Nothing here
 *  waits for a measured size, so the button can't be left undrawn. */
function Shape({
  fill,
  edge,
  line,
}: {
  fill: string;
  /** The outline's colour, if it has one. */
  edge?: string;
  /** The thin inner line's colour, if it has one. */
  line?: string;
}) {
  const { width, height } = CARTOUCHE_END;
  return (
    <View
      pointerEvents="none"
      style={{
        bottom: SPARE,
        left: 0,
        position: "absolute",
        right: 0,
        top: SPARE,
      }}
    >
      <View
        style={{
          backgroundColor: fill,
          borderColor: edge,
          borderBottomWidth: edge ? 1.2 : 0,
          borderTopWidth: edge ? 1.2 : 0,
          bottom: 0,
          // A filled middle runs under the ends, so no gap shows between them.
          left: edge ? width : width - 1,
          position: "absolute",
          right: edge ? width : width - 1,
          top: 0,
        }}
      />
      {line ? (
        <View
          style={{
            borderBottomWidth: 1,
            borderColor: line,
            borderTopWidth: 1,
            bottom: 5,
            left: width,
            position: "absolute",
            right: width,
            top: 5,
          }}
        />
      ) : null}
      {(["left", "right"] as const).map((side) => (
        <View
          key={side}
          style={{
            bottom: 0,
            position: "absolute",
            top: 0,
            transform: [{ scaleX: side === "left" ? 1 : -1 }],
            width,
            [side]: 0,
          }}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
          >
            <Path d={CARTOUCHE_END.fill} fill={fill} />
            {edge ? (
              <Path
                d={CARTOUCHE_END.edge}
                fill="none"
                stroke={edge}
                strokeWidth={1.2}
              />
            ) : null}
            {line ? (
              <Path
                d={CARTOUCHE_END.line}
                fill="none"
                stroke={line}
                strokeWidth={1}
              />
            ) : null}
          </Svg>
        </View>
      ))}
    </View>
  );
}

/** The main action on a star page: Button's primary behaviour in a shape
 *  with curved, pointed ends and a thin inner line. `second` is the action
 *  beside it: the same shape as an outline. */
export function CartoucheButton({
  title,
  second = false,
  busy = false,
  disabled,
  style,
  onPress,
  ...rest
}: Omit<PressableProps, "children" | "style"> & {
  title: string;
  second?: boolean;
  busy?: boolean;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const off = !!disabled && !busy;
  let text = second ? colors.indigo : colors.cottonRaised;
  if (off) {
    text = colors.inkFaint;
  }
  const shape = (pressed: boolean) => {
    if (off) {
      return { edge: colors.lineStrong, fill: "transparent" };
    }
    if (second) {
      return {
        edge: `${colors.indigo}${EDGE_ALPHA}`,
        fill: pressed ? colors.indigoWash : "transparent",
      };
    }
    return {
      fill: pressed ? colors.indigoDeep : colors.indigo,
      line: `${colors.cottonRaised}${LINE_ALPHA}`,
    };
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: !!(disabled || busy) }}
      disabled={disabled || busy}
      {...rest}
      onPress={(e) => {
        if (!second) {
          tapLight();
        }
        onPress?.(e);
      }}
      style={({ pressed }) => [
        {
          alignItems: "center",
          // As wide as its words, not the page.
          alignSelf: "flex-start",
          flexDirection: "row",
          gap: 8,
          justifyContent: "center",
          minHeight: 44,
          paddingHorizontal: 30,
          paddingVertical: SPARE + 6,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      {({ pressed }) => (
        <>
          <Shape {...shape(pressed)} />
          {busy ? <ActivityIndicator color={text} /> : null}
          <Text
            style={{
              color: text,
              flexShrink: 1,
              fontFamily: fonts.readSemiBold,
              fontSize: 15,
              lineHeight: 20,
              textAlign: "center",
            }}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}
