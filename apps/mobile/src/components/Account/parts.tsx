// Small presentational pieces of the Account screen: web's .field,
// .notice-wash, .form-error, .link-btn and the code boxes.
import { forwardRef, useState } from "react";
import type { ReactNode } from "react";
import { Platform, Pressable, TextInput, View } from "react-native";
import type { TextInputInstance, TextInputProps } from "react-native";
import Svg, { Path } from "react-native-svg";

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

/** Google's "G", as on web's Continue with Google button. */
export function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

/** Web's .or-divider: a line, the words, a line. */
export function OrDivider({ children }: { children: string }) {
  const { colors } = useTheme();
  const rule = { backgroundColor: colors.line, flex: 1, height: 1 };
  return (
    <View style={{ alignItems: "center", flexDirection: "row", gap: 12 }}>
      <View style={rule} />
      <Text style={{ color: colors.inkFaint, fontSize: 15, lineHeight: 20 }}>
        {children}
      </Text>
      <View style={rule} />
    </View>
  );
}
