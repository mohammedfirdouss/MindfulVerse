// The Khatm plan (web: apps/web/src/pages/Khatm.tsx): start one on a chosen
// day for 30 days (a juz a day) or 7 (a manzil a day), then a star per part,
// each lit by the reader when it is done.
import {
  endKhatm,
  HIJRI_NOTE,
  hijriDate,
  isDone,
  KHATM_DAYS,
  validDay,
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
import type { KhatmLength, KhatmPlan } from "@mindfulverse/core/khatm";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, useWindowDimensions, View } from "react-native";

import {
  addDays,
  cardState,
  clampStart,
  earliestStart,
  LATEST_START_NOTE,
  latestStart,
  manzilRange,
  partState,
  planSummary,
  startLine,
} from "../src/components/Khatm/khatmModel";
import type { PartState } from "../src/components/Khatm/khatmModel";
import { KhatmStars } from "../src/components/Khatm/KhatmStars";
import {
  useJuzOpening,
  useKhatm,
  usePartHref,
} from "../src/components/Khatm/useKhatm";
import { useSurahNames } from "../src/components/Sessions/useSurahNames";
import { tapSuccess, tickSelection } from "../src/platform/haptics";
import { fonts, space, useTheme } from "../src/theme";
import {
  ArabicText,
  Button,
  CartoucheButton,
  Screen,
  Text,
  UnderlineTabs,
} from "../src/ui";

type Choice = "today" | "tomorrow" | "other";
const CHOICES = [
  { label: "Today", value: "today" },
  { label: "Tomorrow", value: "tomorrow" },
  { label: "Another day", value: "other" },
] as const;

const LENGTHS = [
  { label: "30 days", note: "A juz a day", value: KHATM_DAYS },
  { label: "7 days", note: "A manzil a day", value: MANZIL_DAYS },
] as const;

const heading = { fontSize: 30, letterSpacing: -0.6, lineHeight: 36 } as const;
const small = { fontSize: 14.5, lineHeight: 21 } as const;
const allTodo = (): PartState => "todo";

/** The Islamic date of `day`, with the one note that it may differ by a
 *  day. Left out where the phone can't tell. */
function HijriLines({ day }: { day: string }) {
  const hijri = hijriDate(day);
  if (!hijri) {
    return null;
  }
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="soft">{hijri}</Text>
      <Text variant="muted">{HIJRI_NOTE}</Text>
    </View>
  );
}

/** Today, tomorrow or another day, stepped one day at a time. */
function DayChoice({
  choice,
  other,
  today,
  length,
  onChoice,
  onStep,
}: {
  choice: Choice;
  other: string;
  today: string;
  length: KhatmLength;
  onChoice: (c: Choice) => void;
  onStep: (delta: number) => void;
}) {
  const { colors } = useTheme();
  const atLatest = other >= latestStart(today);
  return (
    <View style={{ gap: space.sm }}>
      <UnderlineTabs
        label="First day"
        options={CHOICES}
        value={choice}
        onChange={onChoice}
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
            kind="ghost"
            title="Earlier"
            accessibilityLabel="One day earlier"
            disabled={other <= earliestStart(today, length)}
            onPress={() => onStep(-1)}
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
            kind="ghost"
            title="Later"
            accessibilityLabel="One day later"
            accessibilityHint={atLatest ? LATEST_START_NOTE : undefined}
            disabled={atLatest}
            onPress={() => onStep(1)}
          />
        </View>
      ) : null}
      {choice === "other" && atLatest ? (
        <Text variant="muted" accessibilityLiveRegion="polite">
          {LATEST_START_NOTE}
        </Text>
      ) : null}
    </View>
  );
}

function StartForm({
  today,
  names,
  startAt,
  onStart,
}: {
  today: string;
  names: Map<number, string>;
  /** A khatm circle's start day, to follow it here. */
  startAt: string | null;
  onStart: () => void;
}) {
  const { colors } = useTheme();
  const [length, setLength] = useState<KhatmLength>(KHATM_DAYS);
  const [choice, setChoice] = useState<Choice>(() => {
    if (startAt === null || startAt === today) {
      return "today";
    }
    return startAt === addDays(today, 1) ? "tomorrow" : "other";
  });
  const [other, setOther] = useState(() =>
    startAt === null
      ? addDays(today, 2)
      : clampStart(startAt, today, KHATM_DAYS)
  );
  const [choosing, setChoosing] = useState(false);
  const { fontScale } = useWindowDimensions();
  const word = length === MANZIL_DAYS ? "manzil" : "juz";
  const startDay = {
    other,
    today,
    tomorrow: addDays(today, 1),
  }[choice];
  const hijri = hijriDate(startDay);
  return (
    <>
      <Text variant="h1" maxFontSizeMultiplier={1.6} style={heading}>
        Read the whole Qur’an
      </Text>
      <UnderlineTabs
        label="How long"
        options={LENGTHS}
        value={length}
        onChange={(next) => {
          tickSelection();
          setLength(next);
          // A shorter plan can't start as far back.
          setOther((d) => clampStart(d, today, next));
        }}
      />
      <KhatmStars length={length} names={names} stateOf={allTodo} />
      <Text variant="soft">{`Each ${word} lights up when you finish it, here or in your own mushaf.`}</Text>
      <View
        style={{
          borderColor: colors.line,
          borderBottomWidth: 1,
          borderTopWidth: 1,
          gap: space.md,
          paddingVertical: 12,
        }}
      >
        <View
          style={{
            alignItems: "center",
            columnGap: space.md,
            flexDirection: "row",
            flexWrap: "wrap",
          }}
        >
          <View
            style={{
              flexBasis: 210 * Math.min(fontScale, 1.6),
              flexGrow: 1,
              flexShrink: 1,
            }}
          >
            <Text
              // The stepper reads out its own day.
              accessibilityLiveRegion={choice === "other" ? "none" : "polite"}
              style={{
                fontFamily: fonts.readSemiBold,
                fontSize: 16.5,
                lineHeight: 23,
              }}
            >
              {startLine(startDay, today)}
            </Text>
            {hijri ? (
              <Text
                variant="muted"
                accessibilityLiveRegion="polite"
                style={small}
              >
                {hijri}
              </Text>
            ) : null}
          </View>
          <Button
            kind="ghost"
            title={choosing ? "Close" : "Change"}
            accessibilityLabel={
              choosing ? "Close first day choice" : "Change the first day"
            }
            accessibilityState={{ expanded: choosing }}
            onPress={() => setChoosing(!choosing)}
          />
        </View>
        {choosing ? (
          <>
            <DayChoice
              choice={choice}
              length={length}
              other={other}
              today={today}
              onChoice={(c) => {
                tickSelection();
                setChoice(c);
              }}
              onStep={(delta) => {
                tickSelection();
                setOther((d) => clampStart(addDays(d, delta), today, length));
              }}
            />
            <Text variant="soft" style={small}>
              {`The last ${word} is on ${shortDate(addDays(startDay, length - 1))}.`}
            </Text>
          </>
        ) : null}
        {hijri ? (
          <Text variant="muted" style={small}>
            {HIJRI_NOTE}
          </Text>
        ) : null}
      </View>
      <CartoucheButton
        title="Start a Khatm plan"
        onPress={() => {
          startKhatm(startDay, length);
          tapSuccess();
          onStart();
        }}
      />
    </>
  );
}

/** The tapped part: what it opens with or covers, reading it, marking it. */
function ChosenPart({
  plan,
  n,
  names,
  onChange,
}: {
  plan: KhatmPlan;
  n: number;
  names: Map<number, string>;
  onChange: () => void;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const partHref = usePartHref(plan);
  const opening = useJuzOpening(plan, n);
  const word = partWord(plan);
  const done = isDone(plan, n);
  const range = word === "manzil" ? manzilRange(n, names) : null;
  const name = partName(plan, n);
  return (
    <View style={{ gap: space.md }}>
      <View
        style={{
          alignItems: "center",
          columnGap: space.md,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexShrink: 1 }}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.indigoDeep,
              fontFamily: fonts.readSemiBold,
              fontSize: 19,
              lineHeight: 25,
            }}
          >
            {range ? `${name}, ${range}` : name}
          </Text>
          {opening ? (
            <Text variant="soft" style={small}>
              Opens with
            </Text>
          ) : null}
        </View>
        {opening ? (
          <ArabicText scale={0.85} style={{ flexShrink: 1 }}>
            {opening}
          </ArabicText>
        ) : null}
      </View>
      <View
        style={{
          alignItems: "center",
          columnGap: 10,
          flexDirection: "row",
          flexWrap: "wrap",
          rowGap: space.sm,
        }}
      >
        <CartoucheButton
          title={`Read ${word} ${n}`}
          onPress={() => router.push(partHref(n))}
        />
        <CartoucheButton
          second
          title={done ? "Mark as not done" : "Mark as done"}
          accessibilityLabel={`Mark ${word} ${n} as ${done ? "not done" : "done"}`}
          onPress={() => {
            markJuz(n, !done);
            if (!done) {
              tapSuccess();
            }
            onChange();
          }}
        />
      </View>
    </View>
  );
}

const SPOKEN = {
  done: ", done",
  late: ", still waiting",
  today: ", today",
  todo: "",
} as const;

export default function KhatmScreen() {
  const { start } = useLocalSearchParams<{ start?: string }>();
  const { plan, day, refresh } = useKhatm();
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
      <Screen key="start" edges="bottom">
        <Stack.Screen options={{ title: "Khatm plan" }} />
        <StartForm
          names={surahNames}
          today={day}
          startAt={validDay(start) ? start : null}
          onStart={refresh}
        />
      </Screen>
    );
  }

  const finished = cardState(plan, day).kind === "finished";
  // A synced plan may be shorter than the one that was tapped.
  const open = tapped && tapped > planLength(plan) ? undefined : tapped;
  const chosen =
    open === undefined && !finished ? todayJuz(plan, day) : (open ?? null);
  const { line, title } = planSummary(plan, day);

  return (
    // Its own key, so a new plan opens at the top, not where the form was.
    <Screen key="plan" edges="bottom">
      <Stack.Screen options={{ title: "Khatm plan" }} />
      <View style={{ gap: space.xs }}>
        <Text variant="h1" maxFontSizeMultiplier={1.6} style={heading}>
          {title}
        </Text>
        <Text variant="soft" accessibilityLiveRegion="polite">
          {line}
        </Text>
      </View>
      {!finished && planDay(plan, day) === 0 ? (
        <HijriLines day={plan.startDay} />
      ) : null}
      <KhatmStars
        length={planLength(plan)}
        names={surahNames}
        stateOf={(n) => partState(plan, n, day)}
        pick={{
          chosen,
          labelOf: (n) =>
            `${partName(plan, n)}${SPOKEN[partState(plan, n, day)]}`,
          onPick: (n) => {
            tickSelection();
            setTapped(chosen === n ? null : n);
          },
        }}
      />
      {chosen === null ? null : (
        <ChosenPart
          n={chosen}
          names={surahNames}
          plan={plan}
          onChange={refresh}
        />
      )}
      <View
        style={{
          alignItems: "flex-start",
          marginLeft: -5,
          marginTop: space.md,
        }}
      >
        <Button kind="ghost" title="End plan" onPress={confirmEnd} />
      </View>
    </Screen>
  );
}
