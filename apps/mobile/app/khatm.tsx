// The Khatm plan (web: apps/web/src/pages/Khatm.tsx): start one on a chosen
// day, then 30 diamonds, one per juz, each marked done by the reader.
import {
  doneCount,
  endKhatm,
  formatStartNote,
  isDone,
  isFinished,
  KHATM_DAYS,
  markJuz,
  planDay,
  shortDate,
  startKhatm,
} from "@mindfulverse/core/khatm";
import { Stack } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { addDays, clampStart } from "../src/components/Khatm/khatmModel";
import { useJuzHref, useKhatm } from "../src/components/Khatm/useKhatm";
import { tapSuccess, tickSelection } from "../src/platform/haptics";
import { fonts, radius, space, useTheme } from "../src/theme";
import {
  AdireCloth,
  Button,
  Card,
  Diamond,
  LinkPressable,
  Screen,
  Segments,
  Text,
  useOnCloth,
} from "../src/ui";

const JUZ = Array.from({ length: KHATM_DAYS }, (_, i) => i + 1);

type Choice = "today" | "tomorrow" | "other";
const CHOICES = [
  { label: "Today", value: "today" },
  { label: "Tomorrow", value: "tomorrow" },
  { label: "Another day", value: "other" },
] as const;

/** The 30 juz as small cotton diamonds on dyed cloth: what the plan is. */
function PlanPreview() {
  const cloth = useOnCloth();
  return (
    <AdireCloth style={{ flexDirection: "row", flexWrap: "wrap", padding: 10 }}>
      {JUZ.map((n) => (
        <View
          key={n}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            alignItems: "center",
            aspectRatio: 1,
            justifyContent: "center",
            width: "10%",
          }}
        >
          <Svg
            width="86%"
            height="86%"
            viewBox="0 0 24 24"
            style={{ position: "absolute" }}
          >
            <Path d="M12 1 L23 12 L12 23 L1 12Z" fill={cloth.strong} />
          </Svg>
          <Text
            style={{
              color: cloth.ground,
              fontFamily: fonts.readSemiBold,
              fontSize: 9,
              lineHeight: 11,
            }}
          >
            {n}
          </Text>
        </View>
      ))}
    </AdireCloth>
  );
}

function StartForm({ today, onStart }: { today: string; onStart: () => void }) {
  const { colors } = useTheme();
  const [choice, setChoice] = useState<Choice>("today");
  const [other, setOther] = useState(addDays(today, 2));
  const step = (delta: number) => {
    tickSelection();
    setOther((d) => clampStart(addDays(d, delta), today));
  };
  const startDay = {
    other,
    today,
    tomorrow: addDays(today, 1),
  }[choice];
  return (
    <View style={{ gap: space.md }}>
      <Text variant="soft">
        Read the whole Qur’an in 30 days, a juz a day. Tap Done when you’ve read
        it, here or from your own mushaf.
      </Text>
      <PlanPreview />
      <View style={{ gap: space.sm }}>
        <Text style={{ fontFamily: fonts.readSemiBold }}>First day</Text>
        <Segments
          label="First day"
          options={CHOICES}
          value={choice}
          onChange={(c) => {
            tickSelection();
            setChoice(c);
          }}
        />
        {choice === "other" ? (
          <View
            style={{
              alignItems: "center",
              flexDirection: "row",
              gap: space.sm,
            }}
          >
            <Button
              kind="secondary"
              title="Earlier"
              accessibilityLabel="One day earlier"
              disabled={other <= addDays(today, -(KHATM_DAYS - 1))}
              onPress={() => step(-1)}
            />
            <Text
              accessibilityLiveRegion="polite"
              style={{
                color: colors.ink,
                flex: 1,
                fontFamily: fonts.readSemiBold,
                textAlign: "center",
              }}
            >
              {shortDate(other)}
            </Text>
            <Button
              kind="secondary"
              title="Later"
              accessibilityLabel="One day later"
              onPress={() => step(1)}
            />
          </View>
        ) : null}
      </View>
      <Text
        variant="soft"
        accessibilityLiveRegion="polite"
        style={{ fontSize: 15, lineHeight: 22 }}
      >
        {`Juz 1 on ${shortDate(startDay)}, juz 30 on ${shortDate(addDays(startDay, KHATM_DAYS - 1))}.`}
      </Text>
      <View style={{ alignItems: "flex-start" }}>
        <Button
          title="Start a Khatm plan"
          onPress={() => {
            startKhatm(startDay);
            tapSuccess();
            onStart();
          }}
        />
      </View>
    </View>
  );
}

export default function KhatmScreen() {
  const { colors } = useTheme();
  const { plan, day, refresh } = useKhatm();
  const juzHref = useJuzHref();
  const [chosen, setChosen] = useState<number | null>(null);

  function confirmEnd() {
    Alert.alert("End this plan?", "You can start a new one any time.", [
      { style: "cancel", text: "Keep it" },
      {
        onPress: () => {
          endKhatm();
          setChosen(null);
          refresh();
        },
        text: "End plan",
      },
    ]);
  }

  if (!plan) {
    return (
      <Screen edges="bottom">
        <Stack.Screen options={{ title: "Khatm plan" }} />
        <StartForm today={day} onStart={refresh} />
      </Screen>
    );
  }

  const current = planDay(plan, day);
  const finished = isFinished(plan);

  return (
    <Screen edges="bottom">
      <Stack.Screen options={{ title: "Khatm plan" }} />
      {finished ? (
        <Text variant="h2">
          You’ve completed the Qur’an. May Allah accept it.
        </Text>
      ) : current === 0 ? (
        <Text variant="soft">{formatStartNote(plan.startDay)}</Text>
      ) : null}
      <Text variant="muted">{`${doneCount(plan)} of ${KHATM_DAYS} done`}</Text>

      <View
        accessibilityRole="list"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}
      >
        {JUZ.map((n) => {
          const done = isDone(plan, n);
          const isToday = n === current;
          const state = done ? ", done" : isToday ? ", today" : "";
          return (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`Juz ${n}${state}`}
              accessibilityState={{ selected: chosen === n }}
              onPress={() => {
                tickSelection();
                setChosen((c) => (c === n ? null : n));
              }}
              style={({ pressed }) => ({
                alignItems: "center",
                backgroundColor:
                  chosen === n || pressed ? colors.indigoWash : "transparent",
                borderRadius: radius.md,
                height: 52,
                justifyContent: "center",
                opacity: done || isToday ? 1 : 0.55,
                width: 52,
              })}
            >
              <Diamond
                label={n}
                size={isToday ? 44 : 40}
                tone={done ? "solid" : "outline"}
              />
            </Pressable>
          );
        })}
      </View>

      {chosen === null ? null : (
        <Card style={{ gap: space.sm }}>
          <Text style={{ fontFamily: fonts.readSemiBold, fontSize: 17 }}>
            {`Juz ${chosen}`}
          </Text>
          <View
            style={{
              alignItems: "center",
              flexDirection: "row",
              gap: space.md,
            }}
          >
            <LinkPressable
              href={juzHref(chosen)}
              accessibilityRole="button"
              style={({ pressed }) => ({
                justifyContent: "center",
                minHeight: 44,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text
                style={{ color: colors.indigo, fontFamily: fonts.readSemiBold }}
              >
                {`Read juz ${chosen}`}
              </Text>
            </LinkPressable>
            <Button
              kind="secondary"
              title={isDone(plan, chosen) ? "Not done" : "Done"}
              accessibilityLabel={
                isDone(plan, chosen)
                  ? `Mark juz ${chosen} as not done`
                  : `Mark juz ${chosen} as done`
              }
              onPress={() => {
                const was = isDone(plan, chosen);
                markJuz(chosen, !was);
                if (!was) {
                  tapSuccess();
                }
                refresh();
              }}
            />
          </View>
        </Card>
      )}

      <View style={{ alignItems: "flex-start", marginTop: space.md }}>
        <Button kind="ghost" title="End plan" onPress={confirmEnd} />
      </View>
    </Screen>
  );
}
