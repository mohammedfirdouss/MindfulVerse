import { useHeaderHeight } from "expo-router/react-navigation";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import type { ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space, useTheme } from "../theme";
import { TopBand } from "./adire";

/** Page container: cotton ground, safe-area aware, web's .container padding
 *  (22dp sides) with a 16dp vertical rhythm between children (.stack).
 *  `scroll={false}` for screens that bring their own list (FlatList etc.).
 *  Inside a Stack screen with a header, pass `edges="bottom"`.
 *  With `edges="both"` (a tab screen) the adire band crowns the page.
 *  Pass `avoidKeyboard` when the page has a text box low down. */
export function Screen({
  children,
  scroll = true,
  edges = "both",
  contentStyle,
  avoidKeyboard = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: "both" | "bottom" | "none";
  contentStyle?: ViewStyle;
  avoidKeyboard?: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const padding: ViewStyle = {
    gap: space.md,
    paddingBottom: (edges === "none" ? 0 : insets.bottom) + space.xxl,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  };
  const band = edges === "both" ? <TopBand /> : null;
  if (!scroll) {
    return (
      <View style={{ backgroundColor: colors.cotton, flex: 1 }}>
        {band}
        <View style={[{ flex: 1 }, padding, contentStyle]}>{children}</View>
      </View>
    );
  }
  const page = (
    <View style={{ backgroundColor: colors.cotton, flex: 1 }}>
      {band}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[padding, contentStyle]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );
  return avoidKeyboard ? <AboveKeyboard>{page}</AboveKeyboard> : page;
}

/** Edge-to-edge Android does not resize the window for the keyboard, and the
 *  header sits above this view (as in app/checkin.tsx). */
function AboveKeyboard({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const headerHeight = useHeaderHeight();
  return (
    <KeyboardAvoidingView
      style={{ backgroundColor: colors.cotton, flex: 1 }}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
