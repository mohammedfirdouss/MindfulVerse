// "I've read this week's verses" and how many in the circle have: a number,
// never who (web: components/CircleRead.tsx). The tick shows only to a member,
// and only once the server answers with a count for the verses shown, so a
// server without the feature shows nothing at all.
import {
  canMarkRead,
  circleReadLine,
  markCircleRead,
  readTickLabel,
} from "@mindfulverse/core/circleReads";
import type { CircleReads } from "@mindfulverse/core/circleReads";
import type { Circle } from "@mindfulverse/core/circles";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Star, Text } from "../../ui";

const SMALL = { fontSize: 15.5, lineHeight: 22 } as const;

export function CircleRead({
  circle,
  joined,
  members,
  reads,
  onReads,
}: {
  circle: Circle;
  joined: boolean;
  members: number | null;
  reads: CircleReads | null;
  onReads: (reads: CircleReads) => void;
}) {
  const { colors } = useTheme();
  // What the tick shows while the server is asked; the answer replaces it.
  const [pending, setPending] = useState<boolean | null>(null);
  const line = circleReadLine(reads, members, circle);
  const offered = canMarkRead(reads, circle, joined);
  if (!offered && line === null) {
    return null;
  }
  const mine = pending ?? reads?.mine ?? false;

  async function toggle() {
    if (pending !== null) {
      return;
    }
    const next = !mine;
    setPending(next);
    const answer = await markCircleRead(circle, next);
    setPending(null);
    if (answer) {
      onReads(answer);
    }
  }

  return (
    <View style={{ alignItems: "flex-start", gap: 2 }}>
      {offered ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: mine }}
          accessibilityLabel={readTickLabel(circle)}
          onPress={() => void toggle()}
          style={({ pressed }) => ({
            alignItems: "center",
            flexDirection: "row",
            gap: space.sm + 2,
            minHeight: 44,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Star label="" size={30} tone={mine ? "done" : "todo"} />
          <Text
            style={{
              color: mine ? colors.indigoDeep : colors.indigo,
              flexShrink: 1,
              fontFamily: fonts.readMedium,
              fontSize: 16,
              lineHeight: 24,
            }}
          >
            {readTickLabel(circle)}
          </Text>
        </Pressable>
      ) : null}
      {line ? (
        <Text variant="soft" style={SMALL} accessibilityLiveRegion="polite">
          {line}
        </Text>
      ) : null}
    </View>
  );
}
