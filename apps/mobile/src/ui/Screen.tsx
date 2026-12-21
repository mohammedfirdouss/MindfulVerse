import { useHeaderHeight } from "expo-router/react-navigation";
import { useCallback, useEffect, useRef } from "react";
import type { ComponentRef, ReactNode } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import type { ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space, useTheme } from "../theme";
import { revealDistance } from "./keyboardReveal";

const IOS = Platform.OS === "ios";

/** Page container: cotton ground, safe-area aware, web's .container padding
 *  (22dp sides) with a 16dp vertical rhythm between children (.stack).
 *  `scroll={false}` for screens that bring their own list (FlatList etc.).
 *  Inside a Stack screen with a header, pass `edges="bottom"`.
 *  With `edges="both"` (a tab screen) the page scrolls under a clear strip
 *  the height of the status bar.
 *  Pass `avoidKeyboard` when the page has a text box low down, and do not
 *  wrap the page in another KeyboardAvoidingView. */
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
  const { scrollRef, onContentSize, onScrollY } = useReveal(
    avoidKeyboard && IOS
  );
  const padding: ViewStyle = {
    gap: space.md,
    paddingBottom: (edges === "none" ? 0 : insets.bottom) + space.xxl,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  };
  const top = edges === "both" ? <StatusBarSpace /> : null;
  if (!scroll) {
    return (
      <View style={{ backgroundColor: colors.cotton, flex: 1 }}>
        {top}
        <View style={[{ flex: 1 }, padding, contentStyle]}>{children}</View>
      </View>
    );
  }
  const page = (
    <View style={{ backgroundColor: colors.cotton, flex: 1 }}>
      {top}
      <ScrollView
        ref={scrollRef}
        automaticallyAdjustKeyboardInsets={avoidKeyboard}
        onScroll={avoidKeyboard && IOS ? onScrollY : undefined}
        onContentSizeChange={avoidKeyboard && IOS ? onContentSize : undefined}
        scrollEventThrottle={16}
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

/** Keeps a scrolling page from showing behind the clock and battery. */
export function StatusBarSpace() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{ backgroundColor: colors.cotton, height: insets.top, zIndex: 1 }}
    />
  );
}

/** iOS brings only the typing cursor above the keyboard, and not again as the
 *  box grows. This scrolls the rest of the way, so the writing and the button
 *  under it stay in view. */
function useReveal(enabled: boolean) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  const contentHeight = useRef(0);

  /** `grown` is how much the page has just grown; left out when the keyboard
   *  opens. */
  const reveal = useCallback((grown?: number) => {
    const input = TextInput.State.currentlyFocusedInput();
    const scroller = scrollRef.current?.getNativeScrollRef();
    const top = keyboardTop.current;
    // Screens underneath stay mounted and hear the keyboard too.
    if (top === null || !input || !scroller?.contains(input)) {
      return;
    }
    scroller.measureInWindow((_sx, viewTop) => {
      input.measureInWindow((_x, fieldTop, _w, fieldHeight) => {
        const distance = revealDistance({
          fieldHeight,
          fieldTop,
          grown,
          keyboardTop: top,
          viewTop,
        });
        if (distance > 0) {
          scrollRef.current?.scrollTo({
            animated: grown === undefined,
            y: scrollY.current + distance,
          });
        }
      });
    });
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const shown = Keyboard.addListener("keyboardDidShow", (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      reveal();
    });
    const hidden = Keyboard.addListener("keyboardDidHide", () => {
      keyboardTop.current = null;
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [enabled, reveal]);

  const onScrollY = (e: { nativeEvent: { contentOffset: { y: number } } }) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  };
  const onContentSize = (_width: number, height: number) => {
    const grown = height - contentHeight.current;
    contentHeight.current = height;
    if (grown > 0) {
      reveal(grown);
    }
  };
  return { onContentSize, onScrollY, scrollRef };
}

/** Edge-to-edge Android does not resize the window for the keyboard, and the
 *  header sits above this view. On iOS the ScrollView makes the room itself,
 *  so this stays off there. */
function AboveKeyboard({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const headerHeight = useHeaderHeight();
  return (
    <KeyboardAvoidingView
      style={{ backgroundColor: colors.cotton, flex: 1 }}
      behavior="padding"
      enabled={!IOS}
      keyboardVerticalOffset={headerHeight}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
