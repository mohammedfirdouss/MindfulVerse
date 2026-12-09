// Small presentational pieces of the Account screen: web's .field,
// .notice-wash, .form-error, .link-btn and the code boxes.
import { forwardRef, useState } from "react";
import type { ReactNode } from "react";
import { Platform, Pressable, TextInput, View } from "react-native";
import type { TextInputInstance, TextInputProps } from "react-native";

import { fonts, radius, space, type as scale, useTheme } from "../../theme";
import { Text } from "../../ui";

/** Labelled text input (web's .field). The label is also the input's
 *  accessibility label, so screen readers announce it on focus. */
export const Field = forwardRef<
  TextInputInstance,
  TextInputProps & { label: string; hint?: string }
>(({ label, hint, style, ...rest }, ref) => {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text
        variant="eyebrow"
        importantForAccessibility="no"
        accessibilityElementsHidden
      >
        {label}
      </Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.inkFaint}
        selectionColor={colors.indigo}
        {...rest}
        style={[
          {
            ...scale.body,
            backgroundColor: colors.cottonRaised,
            borderColor: colors.lineStrong,
            borderRadius: radius.sm,
            borderWidth: 1,
            color: colors.ink,
            fontFamily: fonts.read,
            minHeight: 46,
            paddingHorizontal: 12,
            paddingVertical: 8,
          },
          style,
        ]}
      />
    </View>
  );
});

/** Web's .notice-wash: a calm, pale-indigo message block. Announced politely. */
export function Notice({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: colors.indigoWash,
        borderRadius: radius.md,
        gap: space.sm,
        padding: space.md,
      }}
    >
      {typeof children === "string" ? <Text>{children}</Text> : children}
    </View>
  );
}

/** Web's .form-error, announced as an alert. */
export function FormError({ message }: { message: string | null }) {
  const { colors } = useTheme();
  if (!message) {
    return null;
  }
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={{ color: colors.kola, fontSize: 15.5, lineHeight: 23 }}
    >
      {message}
    </Text>
  );
}

/** Web's .link-btn: inline text action. */
export function LinkButton({
  title,
  onPress,
  disabled,
  hint,
  danger,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  hint?: string;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => ({
        opacity: disabled ? 0.5 : pressed ? 0.6 : 1,
        paddingVertical: 4,
      })}
    >
      <Text
        style={{
          color: danger ? colors.kola : colors.indigo,
          textDecorationLine: "underline",
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** Small print (web's `.soft` at .9rem). */
export function Small({ children }: { children: ReactNode }) {
  return (
    <Text variant="soft" style={{ fontSize: 15, lineHeight: 23 }}>
      {children}
    </Text>
  );
}

const CODE_LENGTH = 6;

/** The 6-digit code from an email, one box a digit (web's CodeInput). It is
 *  one field under the boxes, so pasting and the phone's own suggestion fill
 *  it at once. */
export function CodeBoxes({
  label,
  value,
  onChangeText,
  onSubmitEditing,
  returnKeyType,
  editable,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  onSubmitEditing: () => void;
  returnKeyType: "go" | "next";
  editable: boolean;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(true);
  const active = Math.min(value.length, CODE_LENGTH - 1);
  return (
    <View style={{ gap: space.xs }}>
      <Text
        variant="eyebrow"
        importantForAccessibility="no"
        accessibilityElementsHidden
      >
        {label}
      </Text>
      <View>
        <View
          style={{ flexDirection: "row", gap: space.sm }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <View
              key={i}
              style={{
                alignItems: "center",
                backgroundColor: colors.cottonRaised,
                borderColor:
                  focused && i === active ? colors.indigo : colors.lineStrong,
                borderRadius: radius.md,
                borderWidth: focused && i === active ? 2 : 1,
                flex: 1,
                height: 52,
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: colors.ink,
                  fontFamily: fonts.readMedium,
                  fontSize: 22,
                  fontVariant: ["tabular-nums"],
                  lineHeight: 28,
                }}
              >
                {value[i] ?? ""}
              </Text>
            </View>
          ))}
        </View>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={CODE_LENGTH}
          keyboardType="number-pad"
          inputMode="numeric"
          textContentType="oneTimeCode"
          autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          editable={editable}
          autoFocus
          caretHidden
          selectionColor="transparent"
          style={{
            bottom: 0,
            color: "transparent",
            left: 0,
            position: "absolute",
            right: 0,
            top: 0,
          }}
        />
      </View>
    </View>
  );
}
