// A khatm circle's card (web: components/KhatmCircle.tsx): the whole Qur'an
// together this Ramadan, a juz a day. The 30 juz as the Khatm screen's stars,
// a tick for today's juz (any juz can be picked and ticked, so a missed day
// waits), and how many have read it: a number, never who. The tick shows only
// to a member, once the server has answered, so a server without khatm
// circles shows no tick. Also the start day field for the circle form.
import {
  finishedLine,
  FOLLOW_KHATM_LABEL,
  juzCountLine,
  juzStarState,
  juzTickLabel,
  KHATM_CIRCLE_DAYS,
  KHATM_PLAN_LINE,
  KHATM_WAITS_LINE,
  khatmDay,
  khatmDayLine,
  khatmToday,
  lastNightLine,
  markCircleJuz,
  readJuzLabel,
  startDateLine,
  stepStart,
  todayJuz,
} from "@mindfulverse/core/circleKhatm";
import type { JuzCounts, StartRange } from "@mindfulverse/core/circleKhatm";
import type { KhatmCircle } from "@mindfulverse/core/circles";
import { HIJRI_NOTE, hijriDate } from "@mindfulverse/core/khatm";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Button, Star, Text } from "../../ui";
import { KhatmStars } from "../Khatm/KhatmStars";
import { usePartHref } from "../Khatm/useKhatm";
import { useJuzCounts } from "./useCircleCount";

const SMALL = { fontSize: 15.5, lineHeight: 22 } as const;
const NO_NAMES = new Map<number, string>();

/** The start day in the circle form: 1 Ramadan, a day earlier or later. */
export function KhatmStartField({
  day,
  today,
  range,
  onChange,
}: {
  day: string;
  today: string;
  range: StartRange;
  onChange: (day: string) => void;
}) {
  const { colors } = useTheme();
  const hijri = hijriDate(day);
  return (
    <View
      style={{
        borderBottomColor: colors.line,
        borderBottomWidth: 1,
        borderTopColor: colors.line,
        borderTopWidth: 1,
        gap: space.xs,
        paddingVertical: space.sm,
      }}
    >
      <View
        style={{
          alignItems: "center",
          flexDirection: "row",
          flexWrap: "wrap",
          gap: space.sm,
          justifyContent: "space-between",
        }}
      >
        <View accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
          <Text style={{ fontFamily: fonts.readSemiBold }}>
            {startDateLine(day, today)}
          </Text>
          {hijri ? <Text variant="muted">{hijri}</Text> : null}
        </View>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button
            kind="ghost"
            title="Earlier"
            accessibilityLabel="One day earlier"
            disabled={day <= range.earliest}
            onPress={() => onChange(stepStart(day, -1, range))}
          />
          <Button
            kind="ghost"
            title="Later"
            accessibilityLabel="One day later"
            disabled={day >= range.latest}
            onPress={() => onChange(stepStart(day, 1, range))}
          />
        </View>
      </View>
      <Text variant="soft" style={SMALL}>
        {KHATM_PLAN_LINE}
      </Text>
      {hijri ? (
        <Text variant="muted" style={SMALL}>
          {HIJRI_NOTE}
        </Text>
      ) : null}
    </View>
  );
}

function JuzTick({
  circle,
  juz,
  counts,
  onCounts,
}: {
  circle: KhatmCircle;
  juz: number;
  counts: JuzCounts;
  onCounts: (counts: JuzCounts) => void;
}) {
  const { colors } = useTheme();
  const [pending, setPending] = useState<{ juz: number; on: boolean } | null>(
    null
  );
  const mine =
    pending?.juz === juz ? pending.on : counts.mine[juz - 1] === true;

  async function toggle() {
    if (pending !== null) {
      return;
    }
    const next = !mine;
    setPending({ juz, on: next });
    const answer = await markCircleJuz(circle, juz, next);
    setPending(null);
    if (answer) {
      onCounts(answer);
    }
  }

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: mine }}
      accessibilityLabel={juzTickLabel(juz)}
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
        {juzTickLabel(juz)}
      </Text>
    </Pressable>
  );
}

/** What a khatm circle's card shows between its name and its share links. */
export function KhatmCircleBody({
  circle,
  joined,
  countLine,
}: {
  circle: KhatmCircle;
  joined: boolean;
  countLine: string | null;
}) {
  const { colors } = useTheme();
  const today = khatmToday();
  const [counts, setCounts] = useJuzCounts(circle.code);
  const juzHref = usePartHref(null);
  const day = khatmDay(circle.startDay, today);
  const current = todayJuz(circle.startDay, today);
  // Until a star is tapped, today's juz is open, so the next step shows.
  const [chosen, setChosen] = useState<number | null | undefined>(undefined);
  const picked = chosen === undefined ? current : chosen;
  const dayLine = khatmDayLine(circle.startDay, today);
  const lastNight = lastNightLine(circle.startDay, today);
  const hijri = day < 1 ? hijriDate(circle.startDay) : null;
  const finished = finishedLine(counts);
  const countOfPicked = picked === null ? null : juzCountLine(counts, picked);
  const stateOf = (n: number) => {
    const state = juzStarState(n, day, counts);
    return state === "done-today" ? "done" : state;
  };

  return (
    <>
      <View style={{ gap: 2 }}>
        <Text
          style={{ ...SMALL, fontFamily: fonts.readMedium, fontSize: 16.5 }}
        >
          {KHATM_PLAN_LINE}
        </Text>
        <Text variant="soft" style={SMALL}>
          {startDateLine(circle.startDay, today)}
        </Text>
        {hijri ? (
          <Text variant="muted" style={SMALL}>
            {hijri}
          </Text>
        ) : null}
        {dayLine ? (
          <Text
            style={{
              color: colors.indigoDeep,
              fontFamily: fonts.readSemiBold,
              fontSize: 16.5,
              lineHeight: 24,
            }}
          >
            {dayLine}
          </Text>
        ) : null}
        {lastNight ? (
          <Text variant="soft" style={SMALL}>
            {lastNight}
          </Text>
        ) : null}
      </View>

      <KhatmStars
        length={KHATM_CIRCLE_DAYS}
        names={NO_NAMES}
        stateOf={stateOf}
        pick={{
          chosen: picked,
          labelOf: (n) =>
            `Juz ${n}${counts?.mine[n - 1] ? ", read" : ""}${n === current ? ", today" : ""}`,
          onPick: (n) => setChosen(picked === n ? null : n),
        }}
      />

      {picked === null ? null : (
        <View
          accessibilityLabel={`Juz ${picked}`}
          style={{ alignItems: "flex-start", gap: 2 }}
        >
          <Text variant="h2" style={{ fontSize: 19, lineHeight: 26 }}>
            {picked === current ? `Today: juz ${picked}` : `Juz ${picked}`}
          </Text>
          {joined && counts ? (
            <JuzTick
              circle={circle}
              juz={picked}
              counts={counts}
              onCounts={setCounts}
            />
          ) : null}
          {countOfPicked ? (
            <Text variant="soft" style={SMALL} accessibilityLiveRegion="polite">
              {countOfPicked}
            </Text>
          ) : null}
          <Button
            kind="ghost"
            accessibilityRole="link"
            title={readJuzLabel(picked)}
            onPress={() => router.push(juzHref(picked))}
          />
        </View>
      )}

      <View style={{ alignItems: "flex-start", gap: 2 }}>
        {finished ? (
          <Text variant="soft" style={SMALL}>
            {finished}
          </Text>
        ) : null}
        {countLine ? (
          <Text variant="soft" style={SMALL}>
            {countLine}
          </Text>
        ) : null}
        <Text variant="soft" style={SMALL}>
          {KHATM_WAITS_LINE}
        </Text>
        <Button
          kind="ghost"
          accessibilityRole="link"
          title={FOLLOW_KHATM_LABEL}
          onPress={() =>
            router.push({
              params: { start: circle.startDay },
              pathname: "/khatm",
            })
          }
        />
      </View>
    </>
  );
}
