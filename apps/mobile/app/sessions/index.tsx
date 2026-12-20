// Topic sessions: short guided reflections, a few verses gathered around one
// theme. Port of the "By theme" half of web's pages/Sessions.tsx.
import { loadSessions } from "@mindfulverse/core/data";
import { getAllSessionProgress } from "@mindfulverse/core/progress";
import { sessionStatusText } from "@mindfulverse/core/sessionStatus";
import type { TadabburSession } from "@mindfulverse/core/types";
import { Stack, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { sessionRows } from "../../src/components/Sessions/logic";
import type { SessionRow } from "../../src/components/Sessions/logic";
import { wordActions } from "../../src/components/Tadabbur/layout";
import { fonts, space, useTheme } from "../../src/theme";
import { Button, LinkPressable, Screen, Text } from "../../src/ui";
import { ChevronIcon } from "../../src/ui/icons";

type Status =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; sessions: TadabburSession[] };

const KIND = {
  completed: "done",
  inProgress: "progress",
  new: "new",
} as const;

function stateWords(row: SessionRow): string {
  return sessionStatusText(KIND[row.state], row.step, row.session.steps.length);
}

function Row({ row, first }: { row: SessionRow; first: boolean }) {
  const { colors } = useTheme();
  const state = stateWords(row);
  return (
    <LinkPressable
      href={`/sessions/${row.session.id}`}
      accessibilityLabel={
        state ? `${row.session.theme}. ${state}` : row.session.theme
      }
      style={({ pressed }) => ({
        alignItems: "center",
        backgroundColor: pressed ? colors.indigoWash : "transparent",
        borderColor: colors.line,
        borderTopWidth: first ? 1 : 0,
        borderBottomWidth: 1,
        flexDirection: "row",
        gap: 12,
        minHeight: 56,
        paddingVertical: 12,
      })}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            fontFamily: fonts.readSemiBold,
            fontSize: 17.5,
            lineHeight: 24,
          }}
        >
          {row.session.theme}
        </Text>
        {state ? (
          <Text
            style={{
              color:
                row.state === "inProgress" ? colors.indigo : colors.inkFaint,
              fontSize: 14,
              lineHeight: 20,
            }}
          >
            {state}
          </Text>
        ) : null}
      </View>
      <ChevronIcon color={colors.inkFaint} />
    </LinkPressable>
  );
}

/** How many themes show before the rest fold away (matches web). */
const THEMES_SHOWN = 4;

/** A row that opens to show more theme rows. */
function FoldedRows({
  label,
  rows,
  topBorder,
}: {
  label: string;
  rows: SessionRow[];
  topBorder: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => ({
          alignItems: "center",
          backgroundColor: pressed ? colors.indigoWash : "transparent",
          borderBottomWidth: open ? 0 : 1,
          borderColor: colors.line,
          borderTopWidth: topBorder ? 1 : 0,
          flexDirection: "row",
          gap: 12,
          minHeight: 56,
          paddingVertical: 12,
        })}
      >
        <Text
          style={{
            color: colors.inkSoft,
            flex: 1,
            fontFamily: fonts.readMedium,
          }}
        >
          {label}
        </Text>
        <View style={{ transform: [{ rotate: open ? "-90deg" : "90deg" }] }}>
          <ChevronIcon color={colors.inkFaint} />
        </View>
      </Pressable>
      {open
        ? rows.map((row, i) => (
            <Row key={row.session.id} row={row} first={i === 0} />
          ))
        : null}
    </View>
  );
}

export default function Sessions() {
  const { colors } = useTheme();
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState(getAllSessionProgress);

  useFocusEffect(
    useCallback(() => {
      setProgress(getAllSessionProgress());
    }, [])
  );

  useEffect(() => {
    let alive = true;
    setStatus({ kind: "loading" });
    loadSessions()
      .then((sessions) => {
        if (alive) {
          setStatus({ kind: "ready", sessions });
        }
      })
      .catch(() => {
        if (alive) {
          setStatus({ kind: "error" });
        }
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const rows = useMemo(
    () =>
      status.kind === "ready" ? sessionRows(status.sessions, progress) : [],
    [status, progress]
  );
  const open = rows.filter((r) => r.state !== "completed");
  const shown = open.slice(0, THEMES_SHOWN);
  const more = open.slice(THEMES_SHOWN);
  const done = rows.filter((r) => r.state === "completed");

  return (
    <Screen edges="bottom">
      <Stack.Screen options={{ title: "Tadabbur" }} />
      <Text variant="soft">A few verses on one theme.</Text>

      {status.kind === "loading" ? (
        <View
          style={{ alignItems: "center", flexDirection: "row", gap: space.sm }}
          accessible
          accessibilityLabel="Gathering the sessions"
          accessibilityLiveRegion="polite"
        >
          <ActivityIndicator color={colors.indigo} />
          <Text variant="muted">Gathering the sessions…</Text>
        </View>
      ) : null}

      {status.kind === "error" ? (
        <View style={{ gap: space.md }}>
          <Text variant="h2">We couldn’t reach the sessions</Text>
          <Text variant="muted">
            Something interrupted them loading. Try again in a moment.
          </Text>
          <View style={wordActions}>
            <Button
              kind="ghost"
              title="Try again"
              onPress={() => setAttempt((x) => x + 1)}
            />
          </View>
        </View>
      ) : null}

      {status.kind === "ready" && rows.length === 0 ? (
        <Text variant="muted">No sessions yet.</Text>
      ) : null}

      {shown.length > 0 ? (
        <View>
          {shown.map((row, i) => (
            <Row key={row.session.id} row={row} first={i === 0} />
          ))}
        </View>
      ) : null}

      {more.length > 0 ? (
        <FoldedRows
          label={`More themes (${more.length})`}
          rows={more}
          topBorder={shown.length === 0}
        />
      ) : null}

      {done.length > 0 ? (
        <FoldedRows
          label={`Done (${done.length})`}
          rows={done}
          topBorder={shown.length === 0 && more.length === 0}
        />
      ) : null}
    </Screen>
  );
}
