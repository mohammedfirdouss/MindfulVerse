// Home's Khatm plan (web: apps/web/src/components/KhatmCard.tsx): a week of
// stars, today's juz or manzil to read or mark, then any still waiting.
// Nothing without a plan.
import {
  formatStartNote,
  hijriDate,
  markJuz,
  partWord,
  planDay,
  planLength,
} from "@mindfulverse/core/khatm";
import type { KhatmPlan } from "@mindfulverse/core/khatm";
import { router } from "expo-router";
import { useWindowDimensions, View } from "react-native";

import { tapSuccess } from "../../platform/haptics";
import { space, useTheme } from "../../theme";
import { Button, LinkPressable, Star, Text } from "../../ui";
import { ChevronIcon } from "../../ui/icons";
import { cardState, dayLine, partState } from "../Khatm/khatmModel";
import { usePartHref, useKhatm } from "../Khatm/useKhatm";
import { HomeSection, WORD_INSET } from "./HomeSection";
import { nearParts, partsLabel } from "./khatmRow";

const MAX_STAR = 56;

function PartStars({ plan, day }: { plan: KhatmPlan; day: string }) {
  const { width } = useWindowDimensions();
  const parts = nearParts(planLength(plan), planDay(plan, day));
  const size = Math.min((width - space.lg * 2) / parts.length, MAX_STAR);
  return (
    <View
      accessible
      accessibilityLabel={partsLabel(plan, parts, day)}
      style={{ flexDirection: "row" }}
    >
      {parts.map((n) => (
        <Star key={n} label={n} size={size} tone={partState(plan, n, day)} />
      ))}
    </View>
  );
}

function PartActions({
  n,
  word,
  href,
  onDone,
}: {
  n: number;
  /** "juz" or "manzil". */
  word: string;
  href: ReturnType<ReturnType<typeof usePartHref>>;
  onDone: () => void;
}) {
  return (
    <View
      style={{
        columnGap: space.md,
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        marginHorizontal: WORD_INSET,
      }}
    >
      <Button
        kind="ghost"
        title={`Read ${word} ${n}`}
        onPress={() => router.push(href)}
      />
      <Button
        kind="ghost"
        title="Mark as done"
        accessibilityLabel={`Mark ${word} ${n} as done`}
        onPress={onDone}
      />
    </View>
  );
}

export function KhatmCard() {
  const { colors } = useTheme();
  const { plan, day, refresh } = useKhatm();
  const partHref = usePartHref(plan);
  const state = cardState(plan, day);

  if (!plan || state.kind === "none") {
    return null;
  }
  const word = partWord(plan);

  function done(n: number) {
    markJuz(n, true);
    tapSuccess();
    refresh();
  }

  return (
    <HomeSection
      accessibilityLabel="Your Khatm plan"
      style={{ paddingTop: 10 }}
    >
      <LinkPressable
        href="/khatm"
        accessibilityRole="button"
        accessibilityLabel="Open your Khatm plan"
        style={({ pressed }) => ({
          alignItems: "center",
          flexDirection: "row",
          gap: space.sm,
          minHeight: 44,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Text variant="h2" style={{ flex: 1 }}>
          Khatm plan
        </Text>
        <ChevronIcon color={colors.indigo} />
      </LinkPressable>

      <View style={{ gap: 12 }}>
        {state.kind === "upcoming" ? (
          <Text variant="soft" style={{ fontSize: 15.5, lineHeight: 22 }}>
            {[formatStartNote(state.startDay), hijriDate(state.startDay)]
              .filter(Boolean)
              .join("\n")}
          </Text>
        ) : null}

        {state.kind === "finished" ? (
          <Text variant="soft" style={{ fontSize: 15.5, lineHeight: 22 }}>
            You’ve completed the Qur’an. May Allah accept it.
          </Text>
        ) : null}

        {state.kind === "active" ? (
          <Text variant="soft" style={{ fontSize: 15.5, lineHeight: 22 }}>
            {dayLine(plan, state.day, state.today)}
          </Text>
        ) : null}

        <PartStars plan={plan} day={day} />
      </View>

      {state.kind === "active" ? (
        <View style={{ marginTop: space.xs }}>
          {state.today === null ? null : (
            <PartActions
              n={state.today}
              word={word}
              href={partHref(state.today)}
              onDone={() => done(state.today as number)}
            />
          )}
          {state.waiting.length > 0 ? (
            <View style={{ marginTop: space.sm }}>
              <Text variant="muted" style={{ fontSize: 15, lineHeight: 21 }}>
                Also waiting
              </Text>
              {state.waiting.slice(0, 3).map((n) => (
                <PartActions
                  key={n}
                  n={n}
                  word={word}
                  href={partHref(n)}
                  onDone={() => done(n)}
                />
              ))}
              {state.waiting.length > 3 ? (
                <Text variant="muted" style={{ fontSize: 15, lineHeight: 21 }}>
                  {`and ${state.waiting.length - 3} more`}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </HomeSection>
  );
}
