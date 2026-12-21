import { addEntry, getEntries } from "@mindfulverse/core/journal";
import { composeIntention } from "@mindfulverse/core/surahJournal";
import { useState } from "react";
import { View } from "react-native";
import type { TextInputInstance } from "react-native";

import { tapSuccess } from "../../platform/haptics";
import { fonts, space, useTheme } from "../../theme";
import { Button, Text } from "../../ui";
import { currentIntention } from "./intention";
import { wordActions } from "./layout";
import { LineField } from "./LineField";

/** Keeps a typed intention as the reader starts. False only when saving
 *  failed, so the screen can stay put with the words still there. */
export function keepIntention(
  surah: number,
  surahName: string,
  draft: string
): boolean {
  const entry = composeIntention(
    surah,
    surahName,
    draft,
    currentIntention(getEntries(), surah)
  );
  if (!entry) {
    return true;
  }
  try {
    addEntry(entry);
  } catch {
    return false;
  }
  tapSuccess();
  return true;
}

export function IntentionQuote({
  label,
  body,
}: {
  label: string;
  body: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="eyebrow">{label}</Text>
      <View
        style={{
          borderLeftColor: colors.line,
          borderLeftWidth: 2,
          paddingLeft: 12,
        }}
      >
        <Text selectable>{body}</Text>
      </View>
    </View>
  );
}

/** The draft lives with the screen, so Begin and Continue can keep it. */
export function IntentionField({
  surah,
  draft,
  onDraft,
  failed,
  onFocusInput,
}: {
  surah: number;
  draft: string;
  onDraft: (draft: string) => void;
  failed: boolean;
  onFocusInput?: (input: TextInputInstance) => void;
}) {
  const { colors } = useTheme();
  const [saved] = useState<string | null>(() =>
    currentIntention(getEntries(), surah)
  );
  // A change left unsaved earlier reopens as a change.
  const [editing, setEditing] = useState(
    () => saved !== null && draft.trim() !== "" && draft.trim() !== saved
  );

  if (saved !== null && !editing) {
    return (
      <View style={{ gap: space.xs }}>
        <IntentionQuote label="Why you’re reading this surah" body={saved} />
        <View style={wordActions}>
          <Button
            kind="ghost"
            title="Change"
            accessibilityLabel="Change why you’re reading this surah"
            onPress={() => {
              onDraft(saved);
              setEditing(true);
            }}
          />
        </View>
      </View>
    );
  }

  const label = "Why are you reading this surah now?";
  return (
    <View style={{ gap: space.sm }}>
      <Text
        nativeID="intention-label"
        style={{
          color: colors.indigoDeep,
          fontFamily: fonts.readSemiBold,
          fontSize: 17,
          lineHeight: 24,
        }}
      >
        {label}
      </Text>
      <LineField
        value={draft}
        onChangeText={onDraft}
        onFocusInput={onFocusInput}
        multiline
        accessibilityLabel={label}
        accessibilityLabelledBy="intention-label"
      />
      {editing ? (
        <View style={wordActions}>
          <Button
            kind="ghost"
            title="Cancel"
            onPress={() => {
              onDraft("");
              setEditing(false);
            }}
          />
        </View>
      ) : null}
      {failed ? (
        <Text variant="soft" accessibilityLiveRegion="assertive">
          Couldn’t save it. Your words are still here. Try again.
        </Text>
      ) : null}
    </View>
  );
}
