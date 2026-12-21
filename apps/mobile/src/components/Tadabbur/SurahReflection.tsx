import {
  coveredPassages,
  surahPassages,
} from "@mindfulverse/core/circlePortion";
import type { Passage } from "@mindfulverse/core/circlePortion";
import { loadThemes } from "@mindfulverse/core/data";
import {
  readSurahReflectionDraft,
  writeSurahReflectionDraft,
} from "@mindfulverse/core/drafts";
import { addEntry } from "@mindfulverse/core/journal";
import {
  EMPTY_SURAH_REFLECTION,
  hasSurahReflection,
  passageKey,
  passageLine,
  SURAH_REFLECTION_PROMPTS,
  surahReflectionEntry,
} from "@mindfulverse/core/surahReflection";
import type { SurahReflectionDraft } from "@mindfulverse/core/surahReflection";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { tapSuccess, tickSelection } from "../../platform/haptics";
import { fonts, space, useTheme } from "../../theme";
import { Button, SaveFailed, Text } from "../../ui";
// A reflection on the whole surah: which passage the reader connected to
// most (the surah's own titled passages, as the source writes them), why,
// and anything else. Saved as one journal entry filed under the surah, with
// the same prompt, body and context as web. Shown after the last verse and
// on the surah's page. If the passages can't load, only the open question
// shows.
import { ChevronIcon } from "../../ui/icons";
import { wordActions } from "./layout";
import { LineField } from "./LineField";

const NONE = "none";

/** The folded passage chooser: shows the current choice, opens the list. */
function ChooserToggle({
  label,
  open,
  onPress,
}: {
  label: string;
  open: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityHint="Shows the surah's passages to choose from"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: "center",
        borderBottomColor: colors.lineStrong,
        borderBottomWidth: 1,
        flexDirection: "row",
        gap: space.sm,
        minHeight: 48,
        opacity: pressed ? 0.7 : 1,
        paddingVertical: space.sm,
      })}
    >
      <Text style={{ color: colors.ink, flex: 1 }}>{label}</Text>
      <View style={{ transform: [{ rotate: open ? "-90deg" : "90deg" }] }}>
        <ChevronIcon color={colors.inkFaint} />
      </View>
    </Pressable>
  );
}

function Choice({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={() => {
        tickSelection();
        onPress();
      }}
      style={({ pressed }) => ({
        alignItems: "center",
        borderBottomColor: colors.line,
        borderBottomWidth: 1,
        flexDirection: "row",
        gap: space.sm + 2,
        minHeight: 48,
        opacity: pressed ? 0.7 : 1,
        paddingVertical: space.sm,
      })}
    >
      <View
        style={{
          alignItems: "center",
          borderColor: on ? colors.indigo : colors.lineStrong,
          borderRadius: 999,
          borderWidth: 1.5,
          height: 20,
          justifyContent: "center",
          width: 20,
        }}
      >
        {on ? (
          <View
            style={{
              backgroundColor: colors.indigo,
              borderRadius: 999,
              height: 10,
              width: 10,
            }}
          />
        ) : null}
      </View>
      <Text
        style={{
          color: on ? colors.indigoDeep : colors.inkSoft,
          flex: 1,
          fontFamily: on ? fonts.readMedium : fonts.read,
          fontSize: 15.5,
          lineHeight: 23,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Prompt({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <Text
      style={{
        color: colors.indigoDeep,
        fontFamily: fonts.readSemiBold,
        fontSize: 17,
        lineHeight: 24,
      }}
    >
      {children}
    </Text>
  );
}

export function SurahReflection({
  surah,
  ayahCount,
  onSaved,
}: {
  surah: number;
  ayahCount: number;
  onSaved?: () => void;
}) {
  const { colors } = useTheme();
  const [passages, setPassages] = useState<Passage[]>([]);
  const [draft, setDraft] = useState<SurahReflectionDraft>(() =>
    readSurahReflectionDraft(surah)
  );
  const [choice, setChoice] = useState<string>(draft.passage);
  const [chooserOpen, setChooserOpen] = useState(false);
  const chosen = passages.find((p) => passageKey(p) === choice);
  const chosenLabel = chosen
    ? passageLine(chosen)
    : choice === NONE
      ? SURAH_REFLECTION_PROMPTS.noPassage
      : SURAH_REFLECTION_PROMPTS.choose;
  const [status, setStatus] = useState<"idle" | "kept" | "failed">("idle");

  useEffect(() => {
    let active = true;
    loadThemes()
      .then((themes) => {
        if (active) {
          const own = surahPassages(themes, surah);
          setPassages(own.length > 0 ? coveredPassages(own, ayahCount) : []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [surah, ayahCount]);

  function edit(patch: Partial<SurahReflectionDraft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    writeSurahReflectionDraft(surah, next);
    setStatus("idle");
  }

  function pick(key: string) {
    setChoice(key);
    setChooserOpen(false);
    edit({ passage: key === NONE ? "" : key });
  }

  const canKeep = hasSurahReflection(draft);

  function keep() {
    if (!canKeep) {
      return;
    }
    try {
      addEntry(surahReflectionEntry(surah, draft, passages));
    } catch {
      setStatus("failed");
      return;
    }
    setDraft(EMPTY_SURAH_REFLECTION);
    writeSurahReflectionDraft(surah, EMPTY_SURAH_REFLECTION);
    setChoice("");
    setStatus("kept");
    tapSuccess();
    onSaved?.();
  }

  return (
    <View
      style={{
        borderTopColor: colors.line,
        borderTopWidth: 1,
        gap: space.md,
        paddingTop: space.lg,
      }}
    >
      <Text variant="h2" style={{ fontSize: 19.5, lineHeight: 26 }}>
        {SURAH_REFLECTION_PROMPTS.heading}
      </Text>
      {passages.length > 1 ? (
        <View style={{ gap: space.sm }}>
          <Prompt>{SURAH_REFLECTION_PROMPTS.passage}</Prompt>
          <ChooserToggle
            label={chosenLabel}
            open={chooserOpen}
            onPress={() => setChooserOpen((o) => !o)}
          />
          {chooserOpen ? (
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={SURAH_REFLECTION_PROMPTS.passage}
            >
              {passages.map((p) => (
                <Choice
                  key={passageKey(p)}
                  label={passageLine(p)}
                  on={choice === passageKey(p)}
                  onPress={() => pick(passageKey(p))}
                />
              ))}
              <Choice
                label={SURAH_REFLECTION_PROMPTS.noPassage}
                on={choice === NONE}
                onPress={() => pick(NONE)}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      {draft.passage ? (
        <View style={{ gap: space.sm }}>
          <Prompt>{SURAH_REFLECTION_PROMPTS.why}</Prompt>
          <LineField
            value={draft.why}
            onChangeText={(why) => edit({ why })}
            multiline
            accessibilityLabel={SURAH_REFLECTION_PROMPTS.why}
          />
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        <Prompt>{SURAH_REFLECTION_PROMPTS.more}</Prompt>
        <LineField
          value={draft.more}
          onChangeText={(more) => edit({ more })}
          multiline
          accessibilityLabel={SURAH_REFLECTION_PROMPTS.more}
        />
      </View>
      <View style={{ gap: space.xs }}>
        <View style={wordActions}>
          <Button
            kind="ghost"
            title="Keep in journal"
            onPress={keep}
            disabled={!canKeep}
          />
        </View>
        {status === "kept" ? (
          <Text variant="muted" accessibilityLiveRegion="polite">
            Kept in your journal ✓
          </Text>
        ) : null}
        {status === "failed" ? <SaveFailed /> : null}
      </View>
    </View>
  );
}
