// RN-only time selector (no native date-picker dependency): the reminder
// time moves in 30-minute steps like web's <input type="time" step=1800>,
// with hour jumps for speed. The readout is an "adjustable" element, so
// TalkBack/VoiceOver swipe up/down moves it by 30 minutes.
import { Pressable, useWindowDimensions, View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Text } from "../../ui";
import { formatTime, shiftTime, spokenTime, TIME_STEP_MINUTES } from "./logic";

const PAIRED_FROM = 1.1;

function StepButton({
  label,
  a11y,
  onPress,
  disabled,
  paired,
}: {
  label: string;
  a11y: string;
  /** Large text: two to a line. */
  paired: boolean;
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
      style={({ pressed }) => ({
        flexBasis: paired ? "40%" : "auto",
        flexGrow: paired ? 1 : 0,
        justifyContent: "center",
        minHeight: 44,
        minWidth: 44,
        opacity: disabled ? 0.5 : pressed ? 0.6 : 1,
      })}
    >
      <Text
        style={{
          color: colors.indigo,
          fontFamily: fonts.readMedium,
          fontSize: 15.5,
          lineHeight: 21,
        }}
      >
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
  const { fontScale } = useWindowDimensions();
  const step = TIME_STEP_MINUTES;
  const steps = [
    { a11y: "One hour earlier", label: "−1 h", minutes: -60 },
    { a11y: `${step} minutes earlier`, label: `−${step} min`, minutes: -step },
    { a11y: `${step} minutes later`, label: `+${step} min`, minutes: step },
    { a11y: "One hour later", label: "+1 h", minutes: 60 },
  ];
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
            fontSize: 22,
            lineHeight: 28,
          }}
        >
          {formatTime(value)}
        </Text>
      </View>
      <View
        style={{
          columnGap: space.sm,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        {steps.map(({ a11y, label: words, minutes }) => (
          <StepButton
            key={minutes}
            a11y={a11y}
            disabled={disabled}
            label={words}
            paired={fontScale > PAIRED_FROM}
            onPress={() => onChange(shiftTime(value, minutes))}
          />
        ))}
      </View>
    </View>
  );
}
