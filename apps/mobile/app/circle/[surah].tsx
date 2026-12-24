// A circle's invite link: join the circle on this device, then open its surah
// at the focus verse. It arrives as mindfulverse://circle/abc234 or as the
// shared https://mindfulverse.app/circle/abc234 (older invites use
// mindfulverse.vercel.app, and app.json claims both hosts); expo-router maps
// them all to this route with the code as the param. The https link only opens the app
// once the website serves assetlinks.json for this package (app.json has the
// intent filter); until then it opens the website. Old numeric links
// (/circle/94) only open the surah and never take you out of a circle. A
// device already in three other circles is asked to leave one first.
// Anything else says it isn't a circle link.
import {
  KHATM_CIRCLE_INTRO,
  KHATM_PLAN_LINE,
  KHATM_WAITS_LINE,
  khatmToday,
  readJuzLabel,
  startDateLine,
  todayJuz,
} from "@mindfulverse/core/circleKhatm";
import {
  circlesFull,
  fetchCircle,
  getJoinedCircles,
  isKhatmCircle,
  joinCircle,
} from "@mindfulverse/core/circles";
import type { KhatmCircle } from "@mindfulverse/core/circles";
import { setCircleSurah } from "@mindfulverse/core/circleSurah";
import { HIJRI_NOTE, hijriDate } from "@mindfulverse/core/khatm";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { resolveCircleLink } from "../../src/components/Circles/circleModel";
import { usePartHref } from "../../src/components/Khatm/useKhatm";
import { space, useTheme } from "../../src/theme";
import { CartoucheButton, Text } from "../../src/ui";

const deps = {
  fetch: fetchCircle,
  full: circlesFull,
  join: joinCircle,
  setSurah: setCircleSurah,
};

export default function CircleLink() {
  const { colors } = useTheme();
  const { surah } = useLocalSearchParams<{ surah: string }>();
  const [failure, setFailure] = useState<{
    message: string;
    retry: boolean;
    full: boolean;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [khatm, setKhatm] = useState<KhatmCircle | null>(null);

  useEffect(() => {
    let alive = true;
    setFailure(null);
    void resolveCircleLink(surah, deps).then((target) => {
      if (!alive) {
        return;
      }
      if (target.kind === "failed") {
        setFailure({
          full: false,
          message: target.message,
          retry: target.retry,
        });
        return;
      }
      if (target.kind === "full") {
        setFailure({ full: true, message: target.message, retry: false });
        return;
      }
      if (target.kind === "home") {
        router.replace("/");
        return;
      }
      if (target.kind === "khatm") {
        // A khatm circle has no surah to open: say what it is first.
        const joined = getJoinedCircles().find((c) => c.code === target.code);
        if (joined && isKhatmCircle(joined)) {
          setKhatm(joined);
        } else {
          router.replace("/circles");
        }
        return;
      }
      router.replace({
        params:
          target.verse === null
            ? { surah: String(target.surah) }
            : { surah: String(target.surah), v: String(target.verse) },
        pathname: "/tadabbur/[surah]",
      });
    });
    return () => {
      alive = false;
    };
  }, [surah, attempt]);

  if (khatm && !failure) {
    return <KhatmInvite circle={khatm} />;
  }

  return (
    <View
      style={{
        alignItems: failure ? "flex-start" : "center",
        backgroundColor: colors.cotton,
        flex: 1,
        gap: space.md,
        justifyContent: "center",
        padding: space.lg,
      }}
    >
      {failure ? (
        <>
          <Text variant="soft" accessibilityRole="alert">
            {failure.message}
          </Text>
          {failure.full ? (
            <CartoucheButton
              title="Go to Circles"
              onPress={() => router.replace("/circles")}
            />
          ) : null}
          {failure.retry ? (
            <CartoucheButton
              title="Try again"
              onPress={() => setAttempt((n) => n + 1)}
            />
          ) : null}
          <CartoucheButton
            second
            title="Go home"
            onPress={() => router.replace("/")}
          />
        </>
      ) : (
        <View accessible accessibilityLabel="Opening your circle">
          <ActivityIndicator color={colors.indigo} />
        </View>
      )}
    </View>
  );
}

/** A khatm circle's link, once joined: its name, when it starts, by the
 *  Islamic date too, and the plan. */
function KhatmInvite({ circle }: { circle: KhatmCircle }) {
  const { colors } = useTheme();
  const juzHref = usePartHref(null);
  const today = khatmToday();
  const hijri = hijriDate(circle.startDay);
  const juz = todayJuz(circle.startDay, today);
  return (
    <View
      style={{
        backgroundColor: colors.cotton,
        flex: 1,
        gap: space.md,
        justifyContent: "center",
        padding: space.lg,
      }}
    >
      <View style={{ gap: space.xs }}>
        <Text variant="muted">You’re in the circle</Text>
        <Text variant="h1" maxFontSizeMultiplier={1.6}>
          {circle.name}
        </Text>
        <Text variant="soft">{KHATM_CIRCLE_INTRO}</Text>
      </View>
      <View style={{ gap: 2 }}>
        <Text style={{ color: colors.indigoDeep }}>
          {startDateLine(circle.startDay, today)}
        </Text>
        {hijri ? <Text variant="soft">{hijri}</Text> : null}
        {hijri ? <Text variant="muted">{HIJRI_NOTE}</Text> : null}
      </View>
      <View style={{ gap: 2 }}>
        <Text>{KHATM_PLAN_LINE}</Text>
        <Text variant="soft">{KHATM_WAITS_LINE}</Text>
      </View>
      {juz === null ? (
        <CartoucheButton
          title="Go to your circle"
          onPress={() => router.replace("/circles")}
        />
      ) : (
        <View style={{ alignItems: "flex-start", gap: space.sm }}>
          <CartoucheButton
            title={readJuzLabel(juz)}
            onPress={() => router.replace(juzHref(juz))}
          />
          <CartoucheButton
            second
            title="Your circle"
            onPress={() => router.replace("/circles")}
          />
        </View>
      )}
    </View>
  );
}
