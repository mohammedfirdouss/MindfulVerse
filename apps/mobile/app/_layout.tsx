import "../src/setup"; // MUST stay first: installs shims + configures core (F4)
import { recordVisit } from "@mindfulverse/core/progress";
import { AccountProvider, useAccount } from "@mindfulverse/core/sync/auth";
import { initSync } from "@mindfulverse/core/sync/engine";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useNotificationRouting } from "../src/notifications";
import { onSessionChange } from "../src/session";
import { fonts, ThemeProvider, useTheme } from "../src/theme";
import { ScreenError } from "../src/ui/ErrorScreen";

void SplashScreen.preventAutoHideAsync();

// Same once-per-launch bookkeeping as web's main.tsx.
recordVisit();
AppState.addEventListener("change", (s) => {
  if (s === "active") {
    recordVisit();
  } // idempotent per day
});

initSync();

// A cold deep link (reminder tap → /tadabbur/2?v=255 or /checkin) still gets the
// tabs underneath it, so "back" lands on Home instead of closing the app.
export const unstable_settings = { initialRouteName: "(tabs)" };

/** Expo Router shows this when the layout or its providers break. */
export { AppError as ErrorBoundary } from "../src/ui/ErrorScreen";

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    [fonts.arabic]: require("../assets/fonts/uthmanic-hafs.ttf"),
    [fonts.arabicText]: require("../assets/fonts/noto-naskh-arabic-regular.ttf"),
    [fonts.read]: require("../assets/fonts/outfit-regular.ttf"),
    [fonts.readMedium]: require("../assets/fonts/outfit-medium.ttf"),
    [fonts.readSemiBold]: require("../assets/fonts/outfit-semibold.ttf"),
    [fonts.text]: require("../assets/fonts/literata-regular.ttf"),
    [fonts.textItalic]: require("../assets/fonts/literata-italic.ttf"),
  });
  const ready = fontsLoaded || !!fontError;
  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) {
    return null;
  } // native splash stays up

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AccountProvider>
          <SessionBridge />
          <RootNavigator />
        </AccountProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** Reads the account again when session.ts finds that it changed: the server
 *  is back in reach after a launch without signal, or the session has ended. */
function SessionBridge() {
  const { refresh } = useAccount();
  useEffect(() => onSessionChange(() => void refresh()), [refresh]);
  return null;
}

function RootNavigator() {
  const { colors, scheme } = useTheme();
  useNotificationRouting();
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        // Every screen, tabs included, breaks on its own.
        unstable_screenErrorBoundary={ScreenError}
        screenOptions={{
          headerStyle: { backgroundColor: colors.cotton },
          headerTintColor: colors.indigo,
          // The glass behind the back button follows this, not our colours.
          headerUserInterfaceStyle: scheme,
          headerTitleStyle: {
            color: colors.indigoDeep,
            fontFamily: fonts.readSemiBold,
          },
          headerShadowVisible: false,
          // iOS otherwise labels the back button with the route group, "(tabs)".
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: colors.cotton },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="read/[surah]" options={{ title: "" }} />
        <Stack.Screen name="tadabbur/[surah]" options={{ title: "Tadabbur" }} />
        <Stack.Screen name="checkin" options={{ title: "Check-in" }} />
        <Stack.Screen name="circle/[surah]" options={{ headerShown: false }} />
        <Stack.Screen name="circles/index" options={{ title: "Circles" }} />
        <Stack.Screen name="khatm" options={{ title: "Khatm plan" }} />
      </Stack>
    </>
  );
}
