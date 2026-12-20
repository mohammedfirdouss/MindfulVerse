// The session's last screen (web's SessionPlayer FinalScreen): the journal
// prompt, the reflection, and an optional "What will you do?" that the
// follow-up asks about a week later. Saved with the same prompt, body and
// context as web.
import { addEntry } from "@mindfulverse/core/journal";
import { recordSessionComplete } from "@mindfulverse/core/progress";
import {
  clearSessionDraft,
  readSessionDraft,
  writeSessionDraft,
} from "@mindfulverse/core/sessionDraft";
import { formatSessionBody } from "@mindfulverse/core/tadabburBody";
import type { TadabburSession } from "@mindfulverse/core/types";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import type { TextInputInstance } from "react-native";

import { tapSuccess } from "../../platform/haptics";
import { space, useTheme } from "../../theme";
import { Button, CartoucheButton, Text } from "../../ui";
import { FadeRise } from "../../ui/FadeRise";
import {
  HEADING_MAX_SCALE,
  pageHeading,
  wordActions,
} from "../Tadabbur/layout";
import { LineField } from "../Tadabbur/LineField";

export function FinalScreen({
  session,
  reduce,
  onFocusInput,
  onDone,
}: {
  session: TadabburSession;
  reduce: boolean;
  onFocusInput: (input: TextInputInstance) => void;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const [draft] = useState(() => readSessionDraft(session.id));
  const [body, setBody] = useState(draft.body);
  const [action, setAction] = useState(draft.action);
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");
  const saved = status === "saved";
  const canSave = body.trim().length > 0 && !saved;

  useEffect(() => {
    recordSessionComplete(session.id);
  }, [session.id]);

  function save() {
    if (!canSave) {
      return;
    }
    try {
      addEntry({
        body: formatSessionBody(body, action),
        context: { kind: "session", ref: session.id },
        prompt: session.journalPrompt,
      });
    } catch {
      setStatus("failed");
      return;
    }
    clearSessionDraft(session.id);
    tapSuccess();
    setStatus("saved");
  }

  return (
    <>
      <FadeRise reduce={reduce} style={{ gap: space.xs }}>
        <Text variant="eyebrow">{session.title}</Text>
        <Text
          variant="h1"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={pageHeading}
        >
          A moment to reflect
        </Text>
      </FadeRise>

      <FadeRise reduce={reduce} delay={reduce ? 0 : 60}>
        <View style={{ gap: space.md }}>
          <Text variant="soft">{session.journalPrompt}</Text>
          {saved ? (
            <View style={{ gap: space.xs }}>
              <Text
                variant="soft"
                accessibilityLiveRegion="polite"
                accessibilityRole="text"
              >
                Kept in your journal.
              </Text>
              <View style={wordActions}>
                <Button
                  kind="ghost"
                  title="Go to journal"
                  onPress={() => router.navigate("/journal")}
                />
              </View>
            </View>
          ) : (
            <View style={{ gap: space.md }}>
              <LineField
                nativeID="session-reflection"
                multiline
                accessibilityLabel={session.journalPrompt}
                value={body}
                onChangeText={(v) => {
                  setBody(v);
                  setStatus("idle");
                  writeSessionDraft(session.id, { action, body: v });
                }}
                minHeight={104}
                placeholder="Write what stayed with you…"
                onFocusInput={onFocusInput}
              />
              <View style={{ gap: space.xs + 2 }}>
                <Text
                  variant="soft"
                  nativeID="session-action-label"
                  importantForAccessibility="no"
                >
                  What will you do? (optional)
                </Text>
                <LineField
                  nativeID="session-action"
                  multiline
                  accessibilityLabel="What will you do? (optional)"
                  value={action}
                  onChangeText={(v) => {
                    setAction(v);
                    writeSessionDraft(session.id, { action: v, body });
                  }}
                  onFocusInput={onFocusInput}
                />
              </View>
              <CartoucheButton
                title="Save reflection"
                onPress={save}
                disabled={!canSave}
              />
              {status === "failed" ? (
                <Text
                  variant="soft"
                  accessibilityLiveRegion="assertive"
                  style={{ color: colors.kola }}
                >
                  That reflection couldn’t be kept on this device. Your words
                  are still here. Try again.
                </Text>
              ) : null}
            </View>
          )}
        </View>
      </FadeRise>

      <FadeRise reduce={reduce} delay={reduce ? 0 : 120} style={wordActions}>
        <Button kind="ghost" title="Tadabbur" onPress={onDone} />
      </FadeRise>
    </>
  );
}
