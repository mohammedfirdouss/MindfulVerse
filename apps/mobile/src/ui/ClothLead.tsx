// Web's ClothLead: a page that has little to show yet says what it is for,
// on dyed cloth, with the way to begin.
import { markBounds, markPath } from "@mindfulverse/core/brand";
import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { fonts } from "../theme";
import { AdireCloth, useOnCloth } from "./adire";
import { Text } from "./Text";

/** The app's mark, drawn in the colour of text on the cloth. */
function ClothMark({ size = 34 }: { size?: number }) {
  const cloth = useOnCloth();
  const b = markBounds();
  return (
    <Svg
      width={size}
      height={(size * b.height) / b.width}
      viewBox={`${b.minX} ${b.minY} ${b.width} ${b.height}`}
    >
      <Path d={markPath()} fill={cloth.strong} />
    </Svg>
  );
}

export function ClothLead({
  title,
  mark,
  children,
  actions,
}: {
  title: string;
  mark?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const cloth = useOnCloth();
  return (
    <AdireCloth
      style={{
        columnGap: 14,
        flexDirection: "row",
        paddingHorizontal: 16,
        paddingVertical: 14,
      }}
    >
      <View
        style={{ marginTop: 2 }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {mark ?? <ClothMark />}
      </View>
      <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
        <Text
          accessibilityRole="header"
          style={{
            color: cloth.strong,
            fontFamily: fonts.readSemiBold,
            fontSize: 17,
            lineHeight: 23,
          }}
        >
          {title}
        </Text>
        {children}
        {actions ? (
          <View
            style={{
              alignItems: "center",
              columnGap: 18,
              flexDirection: "row",
              flexWrap: "wrap",
              marginTop: 10,
              rowGap: 8,
            }}
          >
            {actions}
          </View>
        ) : null}
      </View>
    </AdireCloth>
  );
}

/** Body text on the cloth. */
export function ClothText({ children }: { children: ReactNode }) {
  const cloth = useOnCloth();
  return (
    <Text style={{ color: cloth.soft, fontSize: 15, lineHeight: 22 }}>
      {children}
    </Text>
  );
}
