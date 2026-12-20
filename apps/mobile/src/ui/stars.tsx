// Eight-pointed stars on the page that take colour as parts are read. Every
// Svg gets its size in numbers: percent sizes broke on iOS.
import type { SurahMark } from "@mindfulverse/core/progress";
import { useState } from "react";
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";
import Svg, { Path } from "react-native-svg";

import { fonts, space, useTheme } from "../theme";
import { gemPath, starPath } from "./starGeometry";
import { Text } from "./Text";

/** Only "done" and "today" have colour inside, so a filled star always means
 *  progress. "plain" is a number that isn't progress, such as a verse's. */
export type StarTone = "done" | "today" | "late" | "todo" | "plain";

/** A surah's star in a list: blue once finished, gold for the one being
 *  pondered, a gold line for others begun. */
export function surahTone(mark: SurahMark | undefined): StarTone {
  return mark
    ? ({ current: "today", done: "done", started: "late" } as const)[mark]
    : "todo";
}

/** Numbers grow with the system text size until they would leave the star. */
const MAX_NUMBER_SCALE = 1.35;

/** Gold is only for today's and missed parts. */
const STAR_COLORS = {
  dark: {
    doneFill: "#2b3560",
    doneLine: "#5565a3",
    goldFill: "#4a3d22",
    goldLine: "#dcb76c",
    goldText: "#dcb76c",
    line: "#343b58",
  },
  light: {
    doneFill: "#dbe2f7",
    doneLine: "#a9b7e3",
    goldFill: "#f6e6c2",
    goldLine: "#b98a2e",
    goldText: "#80590f",
    line: "#cbd3ea",
  },
} as const;

export function useStarColors() {
  const { colors, scheme } = useTheme();
  return {
    ...STAR_COLORS[scheme],
    picked: colors.indigo,
    soft: colors.inkSoft,
    strong: colors.indigoDeep,
  };
}

export function Star({
  label,
  size,
  tone,
  selected = false,
}: {
  label: number | string;
  size: number;
  tone: StarTone;
  /** Draws a second line inside the star. */
  selected?: boolean;
}) {
  const c = useStarColors();
  const { fill, line } = {
    done: { fill: c.doneFill, line: c.doneLine },
    late: { fill: "none", line: c.goldLine },
    plain: { fill: "none", line: c.doneLine },
    today: { fill: c.goldFill, line: c.goldLine },
    todo: { fill: "none", line: c.line },
  }[tone];
  const mid = size / 2;
  const r = mid - 1.2;
  const fontSize = size * (String(label).length > 2 ? 0.26 : 0.31);
  return (
    <View
      style={{
        alignItems: "center",
        height: size,
        justifyContent: "center",
        width: size,
      }}
    >
      <Svg
        width={size}
        height={size}
        style={{ left: 0, position: "absolute", top: 0 }}
      >
        <Path
          d={starPath(mid, mid, r)}
          fill={fill}
          stroke={line}
          strokeWidth={1.15}
        />
        {selected ? (
          <Path
            d={starPath(mid, mid, r * 0.84)}
            fill="none"
            stroke={c.picked}
            strokeWidth={1.3}
          />
        ) : null}
      </Svg>
      <Text
        maxFontSizeMultiplier={MAX_NUMBER_SCALE}
        numberOfLines={1}
        style={{
          color: tone === "todo" ? c.soft : c.strong,
          fontFamily: tone === "todo" ? fonts.read : fonts.readSemiBold,
          fontSize,
          includeFontPadding: false,
          lineHeight: fontSize * 1.26,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </View>
  );
}

/** The width of a full-bleed row: the window's until it has been measured. */
export function useBleedWidth(): {
  width: number;
  onLayout: (e: LayoutChangeEvent) => void;
} {
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  return {
    onLayout: (e) => setMeasured(e.nativeEvent.layout.width),
    width: measured ?? windowWidth,
  };
}

const NO_GEMS: readonly { x: number; y: number }[] = [];

/** The room stars sit in, from edge to edge of a Screen, with the small
 *  diamonds between them. */
export function StarField({
  width,
  height,
  gems = NO_GEMS,
  gemSize = 6,
  onLayout,
  children,
}: {
  width: number;
  height: number;
  /** Centres of the small diamonds between stars. */
  gems?: readonly { x: number; y: number }[];
  gemSize?: number;
  onLayout: (e: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  const c = useStarColors();
  return (
    <View
      onLayout={onLayout}
      style={{ height, marginHorizontal: -space.lg, overflow: "hidden" }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={{ left: 0, position: "absolute", top: 0 }}
      >
        <Svg width={width} height={height}>
          <Path
            d={gems.map((g) => gemPath(g.x, g.y, gemSize)).join("")}
            fill="none"
            stroke={c.line}
            strokeWidth={1}
          />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/** Pale joined stars beside a heading. Decoration only: never behind words. */
export function StarPattern({
  columns,
  rows,
  pitch = 78,
  opacity,
}: {
  columns: number;
  rows: number;
  pitch?: number;
  /** How strong the star in this column and row is, 0 to 1. */
  opacity?: (column: number, row: number) => number;
}) {
  const c = useStarColors();
  const cells = Array.from({ length: columns * rows }, (_, i) => ({
    column: i % columns,
    row: Math.floor(i / columns),
  }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <Svg width={columns * pitch} height={rows * pitch}>
        {cells.map(({ column, row }) => {
          const x = (column + 0.5) * pitch;
          const y = (row + 0.5) * pitch;
          const r = pitch / 2 - 1;
          const gem =
            column > 0 && row > 0
              ? gemPath(x - pitch / 2, y - pitch / 2, pitch * 0.1)
              : "";
          return (
            <Path
              key={`${column}-${row}`}
              d={`${starPath(x, y, r)}${starPath(x, y, r * 0.6)}${gem}`}
              fill="none"
              opacity={opacity?.(column, row) ?? 1}
              stroke={c.line}
              strokeWidth={1.15}
            />
          );
        })}
      </Svg>
    </View>
  );
}
