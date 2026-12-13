// The Khatm plan (web: apps/web/src/pages/Khatm.tsx): start one on a chosen
// day for 30 days (a juz a day) or 7 (a manzil a day), then a diamond per
// part, each marked done by the reader.
import {
  doneCount,
  endKhatm,
  formatStartNote,
  HIJRI_NOTE,
  hijriDate,
  isDone,
  isFinished,
  KHATM_DAYS,
  MANZIL_DAYS,
  markJuz,
  partName,
  partWord,
  planDay,
  planLength,
  shortDate,
  startKhatm,
  todayJuz,
} from "@mindfulverse/core/khatm";
import type { KhatmLength } from "@mindfulverse/core/khatm";
import { Stack } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import {
  addDays,
  clampStart,
  earliestStart,
  LATEST_START_NOTE,
  latestStart,
  manzilRange,
} from "../src/components/Khatm/khatmModel";
import { usePartHref, useKhatm } from "../src/components/Khatm/useKhatm";
import { useSurahNames } from "../src/components/Sessions/useSurahNames";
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

const parts = (length: number) => Array.from({ length }, (_, i) => i + 1);

type Choice = "today" | "tomorrow" | "other";
const CHOICES = [
  { label: "Today", value: "today" },
  { label: "Tomorrow", value: "tomorrow" },
  { label: "Another day", value: "other" },
] as const;

type LengthChoice = "30" | "7";
const LENGTHS = [
  { label: "30 days", value: "30" },
  { label: "7 days", value: "7" },
] as const;

/** The plan's parts as small cotton diamonds on dyed cloth: what the plan is. */
function PlanPreview({ length }: { length: KhatmLength }) {
  const cloth = useOnCloth();
  return (
    <AdireCloth style={{ flexDirection: "row", flexWrap: "wrap", padding: 10 }}>
      {parts(length).map((n) => (
        <View
          key={n}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            alignItems: "center",
            aspectRatio: 1,
            justifyContent: "center",
            // Ten to a row for 30; all 7 on one row.
            width: length === MANZIL_DAYS ? "14.28%" : "10%",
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

/** The Islamic date of `day`, with the one note that it may differ by a
 *  day. Left out where the phone can't tell. */
function HijriLines({ day, live = false }: { day: string; live?: boolean }) {
  const hijri = hijriDate(day);
  if (!hijri) {
    return null;
  }
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="soft" accessibilityLiveRegion={live ? "polite" : "none"}>
        {hijri}
      </Text>
      <Text variant="muted">{HIJRI_NOTE}</Text>
    </View>
  );
}

function StartForm({ today, onStart }: { today: string; onStart: () => void }) {
  const { colors } = useTheme();
  const [lengthChoice, setLengthChoice] = useState<LengthChoice>("30");
  const length: KhatmLength = lengthChoice === "7" ? MANZIL_DAYS : KHATM_DAYS;
  const [choice, setChoice] = useState<Choice>("today");
  const [other, setOther] = useState(addDays(today, 2));
  const step = (delta: number) => {
    tickSelection();
    setOther((d) => clampStart(addDays(d, delta), today, length));
  };
  const word = length === MANZIL_DAYS ? "manzil" : "juz";
  const atLatest = other >= latestStart(today);
  const startDay = {
    other,
    today,
    tomorrow: addDays(today, 1),
  }[choice];
  return (
    <View style={{ gap: space.md }}>
      <Text variant="soft">
        Read the whole Qur’an in 30 days, a juz a day, or in 7 days, a manzil a
        day. Tap Done when you’ve read it, here or from your own mushaf.
      </Text>
      <View style={{ gap: space.sm }}>
        <Text style={{ fontFamily: fonts.readSemiBold }}>How long</Text>
        <Segments
          label="How long"
          options={LENGTHS}
          value={lengthChoice}
          onChange={(c) => {
            tickSelection();
            setLengthChoice(c);
            // A shorter plan can't start as far back.
            const next = c === "7" ? MANZIL_DAYS : KHATM_DAYS;
            setOther((d) => clampStart(d, today, next));
          }}
        />
      </View>
      <PlanPreview length={length} />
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
              disabled={other <= earliestStart(today, length)}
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
              accessibilityHint={atLatest ? LATEST_START_NOTE : undefined}
              disabled={atLatest}
              onPress={() => step(1)}
            />
          </View>
        ) : null}
        {choice === "other" && atLatest ? (
          <Text variant="muted" accessibilityLiveRegion="polite">
            {LATEST_START_NOTE}
          </Text>
        ) : null}
      </View>
      <Text
        variant="soft"
        accessibilityLiveRegion="polite"
        style={{ fontSize: 15, lineHeight: 22 }}
      >
        {`${word === "juz" ? "Juz" : "Manzil"} 1 on ${shortDate(startDay)}, ${word} ${length} on ${shortDate(addDays(startDay, length - 1))}.`}
      </Text>
      <HijriLines day={startDay} live />
      <View style={{ alignItems: "flex-start" }}>
        <Button
          title="Start a Khatm plan"
          onPress={() => {
            startKhatm(startDay, length);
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
  const partHref = usePartHref(plan);
  const surahNames = useSurahNames();
  // Until a part is tapped, today's is open, so the next step shows.
  const [tapped, setTapped] = useState<number | null | undefined>(undefined);

  function confirmEnd() {
    Alert.alert("End this plan?", "You can start a new one any time.", [
      { style: "cancel", text: "Keep it" },
      {
        onPress: () => {
          endKhatm();
          setTapped(undefined);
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
  const length = planLength(plan);
  const word = partWord(plan);
  const todayPart = finished ? null : todayJuz(plan, day);
  const chosen = tapped === undefined ? todayPart : tapped;
  const range = chosen === null ? null : manzilRange(chosen, surahNames);

  return (
    <Screen edges="bottom">
      <Stack.Screen options={{ title: "Khatm plan" }} />
      {finished ? (
        <Text variant="h2">
          You’ve completed the Qur’an. May Allah accept it.
        </Text>
      ) : current === 0 ? (
        <>
          <Text variant="soft">{formatStartNote(plan.startDay)}</Text>
          <HijriLines day={plan.startDay} />
        </>
      ) : null}
      <Text variant="muted">{`${doneCount(plan)} of ${length} done`}</Text>

      <View
        accessibilityRole="list"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}
      >
        {parts(length).map((n) => {
          const done = isDone(plan, n);
          const isToday = n === current;
          const state = done ? ", done" : isToday ? ", today" : "";
          return (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`${partName(plan, n)}${state}`}
              accessibilityState={{ selected: chosen === n }}
              onPress={() => {
                tickSelection();
                setTapped(chosen === n ? null : n);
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
            {partName(plan, chosen)}
          </Text>
          {word === "manzil" && range ? (
            <Text variant="soft">{range}</Text>
          ) : null}
          <View
            style={{
              alignItems: "center",
              flexDirection: "row",
              gap: space.md,
            }}
          >
            <LinkPressable
              href={partHref(chosen)}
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
                {`Read ${word} ${chosen}`}
              </Text>
            </LinkPressable>
            <Button
              kind="secondary"
              title={isDone(plan, chosen) ? "Not done" : "Done"}
              accessibilityLabel={
                isDone(plan, chosen)
                  ? `Mark ${word} ${chosen} as not done`
                  : `Mark ${word} ${chosen} as done`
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
