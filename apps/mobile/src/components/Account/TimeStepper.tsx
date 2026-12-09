// RN-only time selector (no native date-picker dependency): the reminder
// time moves in 30-minute steps like web's <input type="time" step=1800>,
// with hour jumps for speed. The readout is an "adjustable" element, so
// TalkBack/VoiceOver swipe up/down moves it by 30 minutes.
import { Pressable, View } from "react-native";

import { fonts, radius, space, useTheme } from "../../theme";
import { Text } from "../../ui";
import { formatTime, shiftTime, spokenTime, TIME_STEP_MINUTES } from "./logic";

function StepButton({
  label,
  a11y,
  onPress,
  disabled,
}: {
  label: string;
  a11y: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        alignItems: "center",
        backgroundColor: pressed ? colors.indigoWash : colors.cottonRaised,
        borderColor: colors.lineStrong,
        borderRadius: radius.sm,
        borderWidth: 1,
        justifyContent: "center",
        minHeight: 44,
        minWidth: 48,
        opacity: disabled ? 0.5 : 1,
        paddingHorizontal: space.sm,
      })}
    >
      <Text style={{ color: colors.indigo, fontSize: 15, lineHeight: 20 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function TimeStepper({
  label,
  value,
  onChange,
  disabled,
}: {
  /** e.g. "Remind me at" — prefixes the spoken value. */
  label: string;
  value: string;
  onChange: (t: string) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const step = TIME_STEP_MINUTES;
  return (
    <View style={{ gap: space.sm }}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: spokenTime(value) }}
        accessibilityState={{ disabled: !!disabled }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => {
          if (disabled) {
            return;
          }
          if (e.nativeEvent.actionName === "increment") {
            onChange(shiftTime(value, step));
          }
          if (e.nativeEvent.actionName === "decrement") {
            onChange(shiftTime(value, -step));
          }
        }}
        style={{
          alignItems: "baseline",
          flexDirection: "row",
          flexWrap: "wrap",
          gap: space.sm,
        }}
      >
        <Text variant="soft" style={{ fontSize: 15, lineHeight: 22 }}>
          {label}
        </Text>
        <Text
          style={{
            color: colors.indigoDeep,
            fontFamily: fonts.readSemiBold,
            fontSize: 20,
            lineHeight: 26,
          }}
        >
          {formatTime(value)}
        </Text>
      </View>
      {/* Two pairs, earlier | later; the pairs wrap on very narrow screens. */}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: space.sm,
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <StepButton
            label="−1 h"
            a11y="One hour earlier"
            disabled={disabled}
            onPress={() => onChange(shiftTime(value, -60))}
          />
          <StepButton
            label={`−${step} min`}
            a11y={`${step} minutes earlier`}
            disabled={disabled}
            onPress={() => onChange(shiftTime(value, -step))}
          />
        </View>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <StepButton
            label={`+${step} min`}
            a11y={`${step} minutes later`}
            disabled={disabled}
            onPress={() => onChange(shiftTime(value, step))}
          />
          <StepButton
            label="+1 h"
            a11y="One hour later"
            disabled={disabled}
            onPress={() => onChange(shiftTime(value, 60))}
          />
        </View>
      </View>
    </View>
  );
}
