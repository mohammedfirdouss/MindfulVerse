// Home's Khatm plan card (web: apps/web/src/components/KhatmCard.tsx): today's
// juz or manzil with Read and Done, then any still waiting. Nothing without a
// plan.
import {
  formatStartNote,
  hijriDate,
  markJuz,
  partWord,
} from "@mindfulverse/core/khatm";
import { View } from "react-native";

import { tapSuccess } from "../../platform/haptics";
import { fonts, space, useTheme } from "../../theme";
import { Button, Card, LinkPressable, Text } from "../../ui";
import { ChevronIcon } from "../../ui/icons";
import { cardState, dayLine } from "../Khatm/khatmModel";
import { usePartHref, useKhatm } from "../Khatm/useKhatm";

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
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", flexDirection: "row", gap: space.sm }}>
      <LinkPressable
        href={href}
        accessibilityRole="button"
        accessibilityLabel={`Read ${word} ${n}`}
        style={({ pressed }) => ({
          justifyContent: "center",
          minHeight: 44,
          opacity: pressed ? 0.7 : 1,
          paddingRight: space.sm,
        })}
      >
        <Text style={{ color: colors.indigo, fontFamily: fonts.readSemiBold }}>
          {`Read ${word} ${n}`}
        </Text>
      </LinkPressable>
      <Button
        kind="secondary"
        title="Done"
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
    <Card accessibilityLabel="Your Khatm plan" style={{ gap: space.sm }}>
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
        <Text
          style={{
            color: colors.ink,
            flex: 1,
            fontFamily: fonts.readSemiBold,
            fontSize: 17,
          }}
        >
          Khatm plan
        </Text>
        <ChevronIcon color={colors.inkFaint} />
      </LinkPressable>

      {state.kind === "upcoming" ? (
        <Text variant="soft">
          {[formatStartNote(state.startDay), hijriDate(state.startDay)]
            .filter(Boolean)
            .join("\n")}
        </Text>
      ) : null}

      {state.kind === "finished" ? (
        <Text variant="soft">
          You’ve completed the Qur’an. May Allah accept it.
        </Text>
      ) : null}

      {state.kind === "active" ? (
        <>
          <Text variant="soft">{dayLine(plan, state.day, state.today)}</Text>
          {state.today === null ? null : (
            <PartActions
              n={state.today}
              word={word}
              href={partHref(state.today)}
              onDone={() => done(state.today as number)}
            />
          )}
          {state.waiting.length > 0 ? (
            <View style={{ gap: 2, marginTop: space.xs }}>
              <Text variant="muted">Also waiting</Text>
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
                <Text variant="muted">{`and ${state.waiting.length - 3} more`}</Text>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}
