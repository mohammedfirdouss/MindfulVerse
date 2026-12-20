import { useState } from "react";
import { Platform, View } from "react-native";

import { space } from "../../theme";
import { CartoucheButton, Text } from "../../ui";
import { LineInput } from "./LineInput";

/** The "Go to a verse" sheet body: number field + Go (the keyboard's Go key
 *  submits too). Keeps its own input state so typing doesn't re-render the
 *  verse list. Out-of-range numbers stay put with a quiet hint. */
export function JumpToVerse({
  max,
  onJump,
}: {
  max: number;
  onJump: (n: number) => void;
}) {
  const [value, setValue] = useState("");
  const [hint, setHint] = useState("");
  function go() {
    const n = Number(value);
    if (!value || !Number.isInteger(n) || n < 1 || n > max) {
      setHint(`This surah has verses 1 to ${max}.`);
      return;
    }
    onJump(n);
  }
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="muted" style={{ fontSize: 14, lineHeight: 20 }}>
        Verse number
      </Text>
      <View
        style={{
          alignItems: "center",
          flexDirection: "row",
          flexWrap: "wrap",
          gap: space.md,
        }}
      >
        <LineInput
          value={value}
          onChangeText={(t) => {
            setValue(t.replaceAll(/\D/gu, ""));
            setHint("");
          }}
          onSubmitEditing={go}
          autoFocus
          keyboardType="number-pad"
          // On iOS this floats a second Go button above the number pad.
          returnKeyType={Platform.OS === "android" ? "go" : undefined}
          maxLength={3}
          placeholder={`1–${max}`}
          accessibilityLabel="Verse number"
          accessibilityHint={`1 to ${max}`}
          boxStyle={{ flexBasis: 120, flexGrow: 0, flexShrink: 1 }}
          style={{ fontSize: 18 }}
        />
        <CartoucheButton
          title="Go"
          onPress={go}
          accessibilityLabel="Go to verse"
        />
      </View>
      <Text
        variant="muted"
        accessibilityLiveRegion="polite"
        accessibilityRole={hint ? "alert" : undefined}
        style={{ fontSize: 14, lineHeight: 20, minHeight: 20 }}
      >
        {hint}
      </Text>
    </View>
  );
}
