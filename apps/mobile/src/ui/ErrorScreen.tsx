import { router, usePathname } from "expo-router";
import type { ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useContext, useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { errorText, homeIsOpen } from "../errorRecovery";
import { openTab } from "../openTab";
import { space, ThemeProvider, useTheme } from "../theme";
import { Button } from "./Button";
import { Text } from "./Text";

/** Shown in place of one broken screen; the tabs and header stay usable.
 *  It avoids Screen, whose safe-area hook throws without its provider. The
 *  error itself is never shown: it could hold the person's writing. */
export function ScreenError({ retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  const insets = useContext(SafeAreaInsetsContext);
  const pathname = usePathname();
  const [goingHome, setGoingHome] = useState(false);

  useEffect(() => {
    if (homeIsOpen(goingHome, pathname)) {
      setGoingHome(false);
      void retry();
    }
  }, [goingHome, pathname, retry]);

  return (
    <ScrollView
      style={{ backgroundColor: colors.cotton, flex: 1 }}
      contentContainerStyle={{
        flexGrow: 1,
        gap: space.lg,
        justifyContent: "center",
        paddingBottom: (insets?.bottom ?? 0) + space.xxl,
        paddingHorizontal: space.lg,
        paddingTop: (insets?.top ?? 0) + space.xxl,
      }}
    >
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={{ gap: space.md }}
      >
        <Text variant="h1">{errorText.title}</Text>
        <Text variant="soft">{errorText.body}</Text>
        <Text variant="soft">{errorText.saved}</Text>
      </View>
      <View style={{ gap: space.sm }}>
        <Button title={errorText.retry} onPress={() => void retry()} />
        <Button
          title={errorText.home}
          kind="secondary"
          onPress={() => {
            setGoingHome(true);
            openTab(router, "/");
          }}
        />
      </View>
    </ScrollView>
  );
}

/** Shown when the root layout itself breaks. The app's providers are gone by
 *  then, so it reads the theme again (light if storage can't be read). */
export function AppError(props: ErrorBoundaryProps) {
  return (
    <ThemeProvider>
      <ErrorStatusBar />
      <ScreenError {...props} />
    </ThemeProvider>
  );
}

function ErrorStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />;
}
