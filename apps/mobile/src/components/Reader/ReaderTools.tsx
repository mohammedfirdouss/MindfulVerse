import type { ReadView } from "@mindfulverse/core/readingPrefs";
// Port of apps/web/src/components/ReaderTools.tsx: one row under the title with the Translation / Reading switch in plain sight, the numbered
// star ("Go to a verse") and "Aa" ("Text size"), and the two sheets they
// open. The open sheet is owned by the
// screen, not this row: the list header remounts when the view changes, and
// the settings sheet must stay open through that.
import { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, View } from "react-native";

import { tickSelection } from "../../platform/haptics";
import { fonts, space, useTheme } from "../../theme";
import { Button, Sheet, Star, Text } from "../../ui";
import { JumpToVerse } from "./JumpToVerse";
import { ReadingControls } from "./ReadingControls";
import { Segmented } from "./Segmented";

export type ReaderPanel = "contents" | "display" | "jump" | null;

export function ReaderToolbar({
  onOpen,
  view,
  onView,
}: {
  onOpen: (p: Exclude<ReaderPanel, null>) => void;
  view: ReadView;
  onView: (v: ReadView) => void;
}) {
  const { colors } = useTheme();
  const tool = ({ pressed }: { pressed: boolean }) => ({
    alignItems: "center" as const,
    backgroundColor: pressed ? colors.indigoWash : "transparent",
    borderRadius: 22,
    minHeight: 44,
    justifyContent: "center" as const,
    transform: [{ scale: pressed ? 0.94 : 1 }],
    minWidth: 44,
  });
  return (
    <Segmented<ReadView>
      accessibilityLabel="Reading view"
      value={view}
      onChange={(v) => {
        if (v !== view) {
          tickSelection();
        }
        onView(v);
      }}
      options={[
        {
          accessibilityLabel: "Translation view: Arabic with English",
          key: "translation",
          label: "Translation",
        },
        {
          accessibilityLabel: "Reading view: Arabic only",
          key: "reading",
          label: "Reading",
        },
      ]}
    >
      <View
        style={{
          alignItems: "center",
          flexDirection: "row",
          marginLeft: "auto",
          marginRight: -space.sm,
        }}
      >
        <Pressable
          onPress={() => onOpen("jump")}
          accessibilityRole="button"
          accessibilityLabel="Go to a verse"
          style={tool}
        >
          <View
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            <Star label="#" size={32} tone="plain" />
          </View>
        </Pressable>
        <Pressable
          onPress={() => onOpen("display")}
          accessibilityRole="button"
          accessibilityLabel="Text size"
          style={tool}
        >
          <Text
            importantForAccessibility="no"
            accessibilityElementsHidden
            style={{
              color: colors.indigo,
              fontFamily: fonts.readSemiBold,
              fontSize: 18,
              lineHeight: 24,
            }}
          >
            Aa
          </Text>
        </Pressable>
      </View>
    </Segmented>
  );
}

export function ReadingSettingsSheet({
  onClose,
  sizeKey,
  onSize,
}: {
  onClose: () => void;
  sizeKey: string;
  onSize: (k: string) => void;
}) {
  return (
    <Sheet label="Text size" title="Text size" onClose={onClose} scroll>
      <ReadingControls sizeKey={sizeKey} onSize={onSize} />
      <View
        style={{
          alignItems: "flex-start",
          marginLeft: -5,
          paddingTop: space.md,
        }}
      >
        <Button title="Done" kind="ghost" onPress={onClose} />
      </View>
    </Sheet>
  );
}

export function JumpSheet({
  onClose,
  max,
  onJump,
}: {
  onClose: () => void;
  max: number;
  onJump: (n: number) => void;
}) {
  const lift = useKeyboardLift();
  return (
    <Sheet label="Go to a verse" title="Go to a verse" onClose={onClose} scroll>
      <JumpToVerse max={max} onJump={onJump} />
      <View style={{ height: lift }} />
    </Sheet>
  );
}

/** iOS doesn't resize a Modal for the keyboard (Android's modal window does),
 *  so the short jump sheet grows by the keyboard's height to stay above it. */
function useKeyboardLift(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios") {
      return;
    }
    const show = Keyboard.addListener("keyboardWillShow", (e) =>
      setH(e.endCoordinates.height)
    );
    const hide = Keyboard.addListener("keyboardWillHide", () => setH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return h;
}
