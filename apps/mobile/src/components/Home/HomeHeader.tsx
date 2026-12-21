// The top of Home: the date, the greeting with pale stars beside it, and the
// returning line under a star for each day, up to a week.
import { useWindowDimensions, View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Star, StarPattern, Text } from "../../ui";
import { streakStars } from "./homeModel";

const PITCH = 64;
const ROWS = 2;
const STREAK_STAR = 26;

/** Room kept clear of words for the pattern: none at large text sizes. */
function patternWidth(width: number, fontScale: number): number {
  if (fontScale > 1.3) {
    return 0;
  }
  return width < 360 ? 60 : 107;
}

export function HomeHeader({
  date,
  greeting,
  returning,
  streak,
}: {
  date: string;
  greeting: string;
  /** "Day 5 of returning to the Qur’an", a welcome back, or nothing. */
  returning: string | null;
  streak: number;
}) {
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const room = patternWidth(width, fontScale);
  const stars = streakStars(streak);
  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          gap: 4,
          minHeight: room > 0 ? ROWS * PITCH - space.lg : undefined,
          paddingRight: Math.max(room - space.lg, 0),
          paddingTop: space.xs,
        }}
      >
        {room > 0 ? (
          <View
            pointerEvents="none"
            style={{
              height: ROWS * PITCH,
              overflow: "hidden",
              position: "absolute",
              right: -space.lg,
              top: -space.lg,
              width: room,
            }}
          >
            <StarPattern columns={2} rows={ROWS} pitch={PITCH} />
          </View>
        ) : null}
        <Text variant="muted" style={{ fontSize: 14.5, lineHeight: 20 }}>
          {date}
        </Text>
        <Text
          variant="h1"
          maxFontSizeMultiplier={1.6}
          style={{ fontSize: 30, letterSpacing: -0.6, lineHeight: 36 }}
        >
          {greeting}
        </Text>
      </View>
      {returning ? (
        <View accessible accessibilityLabel={returning} style={{ gap: 6 }}>
          {stars.length > 0 ? (
            <View style={{ flexDirection: "row", gap: 5 }}>
              {stars.map((tone, i) => (
                <Star key={i} label="" size={STREAK_STAR} tone={tone} />
              ))}
            </View>
          ) : null}
          <Text
            style={{
              color: colors.indigoDeep,
              fontFamily: fonts.readMedium,
              fontSize: 16,
              lineHeight: 22,
            }}
          >
            {returning}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
