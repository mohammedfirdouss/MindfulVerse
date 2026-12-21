// The plan's parts as stars: thirty juz in a grid, or seven
// manzils down the side with the surahs each one covers.
import { MANZIL_DAYS } from "@mindfulverse/core/khatm";
import type { KhatmLength } from "@mindfulverse/core/khatm";
import { Pressable, useWindowDimensions, View } from "react-native";

import { fonts, space } from "../../theme";
import { Star, StarField, Text, useBleedWidth, useStarColors } from "../../ui";
import { manzilRange, partRows } from "./khatmModel";
import type { PartState } from "./khatmModel";

interface StarsProps {
  stateOf: (n: number) => PartState;
  /** The reader's plan. Left out, the stars only show what a plan is. */
  pick?: {
    chosen: number | null;
    labelOf: (n: number) => string;
    onPick: (n: number) => void;
  };
}

const MAX_CELL = 88;
const WIDE = 640;
const GRID_PAD = 2;
/** Room each side, the same as the text margin, so the outer stars line up with the words
 *  while the diamonds behind them still run edge to edge. */
const GRID_EDGE = space.lg;

function JuzStars({ length, stateOf, pick }: StarsProps & { length: number }) {
  const { width, onLayout } = useBleedWidth();
  const perRow = width >= WIDE ? 10 : 6;
  const cell = Math.min((width - GRID_EDGE * 2) / perRow, MAX_CELL);
  const left = (width - cell * perRow) / 2;
  const rows = partRows(length, perRow);
  const gems = rows.slice(1).flatMap((_, r) =>
    Array.from({ length: perRow + 1 }, (_gem, i) => ({
      x: left + i * cell,
      y: GRID_PAD + (r + 1) * cell,
    }))
  );
  return (
    <StarField
      gems={gems}
      height={rows.length * cell + GRID_PAD * 2}
      width={width}
      onLayout={onLayout}
    >
      <View
        accessibilityElementsHidden={!pick}
        accessibilityRole="list"
        importantForAccessibility={pick ? "auto" : "no-hide-descendants"}
        style={{ left, position: "absolute", top: GRID_PAD }}
      >
        {rows.map((row) => (
          <View key={row[0]} style={{ flexDirection: "row" }}>
            {row.map((n) =>
              pick ? (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  accessibilityLabel={pick.labelOf(n)}
                  accessibilityState={{ selected: pick.chosen === n }}
                  onPress={() => pick.onPick(n)}
                  style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                >
                  <Star
                    label={n}
                    selected={pick.chosen === n}
                    size={cell}
                    tone={stateOf(n)}
                  />
                </Pressable>
              ) : (
                <Star key={n} label={n} size={cell} tone={stateOf(n)} />
              )
            )}
          </View>
        ))}
      </View>
    </StarField>
  );
}

const ROW = 56;
const LIST_PAD = 2;
const STAR_LEFT = space.lg - 2;
const MAX_TEXT_SCALE = 1.6;
const STATUS = {
  done: "Done",
  late: "Waiting",
  today: "Today",
  todo: null,
} as const;

function ManzilRow({
  n,
  names,
  state,
  selected,
  stacked,
}: {
  n: number;
  names: Map<number, string>;
  state: PartState;
  selected: boolean;
  /** Large text: the status goes under the surahs. */
  stacked: boolean;
}) {
  const c = useStarColors();
  const gold = state === "today" || state === "late";
  const status = STATUS[state];
  return (
    <>
      <Star label={n} selected={selected} size={ROW} tone={state} />
      <View
        style={{
          alignItems: stacked ? "flex-start" : "center",
          flex: 1,
          flexDirection: stacked ? "column" : "row",
          gap: stacked ? 0 : 10,
        }}
      >
        <Text
          maxFontSizeMultiplier={MAX_TEXT_SCALE}
          numberOfLines={2}
          style={{
            color: state === "done" || state === "today" ? c.strong : c.soft,
            flexGrow: stacked ? 0 : 1,
            flexShrink: 1,
            fontFamily:
              selected || state === "today"
                ? fonts.readSemiBold
                : fonts.readMedium,
            fontSize: 17,
            lineHeight: 22,
          }}
        >
          {manzilRange(n, names)}
        </Text>
        {status ? (
          <Text
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            style={{
              color: gold ? c.goldText : c.soft,
              fontSize: 14.5,
              lineHeight: 20,
            }}
          >
            {status}
          </Text>
        ) : null}
      </View>
    </>
  );
}

function ManzilStars({
  names,
  stateOf,
  pick,
}: StarsProps & { names: Map<number, string> }) {
  const { width, onLayout } = useBleedWidth();
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(fontScale, MAX_TEXT_SCALE);
  const stacked = scale > 1.15;
  // Two lines of surahs, and the status under them when stacked.
  const rowHeight = Math.max(ROW, Math.ceil((stacked ? 64 : 44) * scale) + 4);
  const parts = Array.from({ length: MANZIL_DAYS }, (_, i) => i + 1);
  const gems = parts.slice(1).flatMap((_, i) => {
    const y = LIST_PAD + (i + 1) * rowHeight;
    return [
      { x: STAR_LEFT, y },
      { x: STAR_LEFT + ROW, y },
    ];
  });
  const row = {
    alignItems: "center",
    flexDirection: "row",
    gap: 20,
    height: rowHeight,
    paddingLeft: STAR_LEFT,
    paddingRight: space.lg,
  } as const;
  return (
    <StarField
      gemSize={5}
      gems={gems}
      height={MANZIL_DAYS * rowHeight + LIST_PAD * 2}
      width={width}
      onLayout={onLayout}
    >
      <View accessibilityRole="list" style={{ paddingTop: LIST_PAD }}>
        {parts.map((n) => {
          const content = (
            <ManzilRow
              n={n}
              names={names}
              selected={pick?.chosen === n}
              stacked={stacked}
              state={stateOf(n)}
            />
          );
          const range = manzilRange(n, names);
          return pick ? (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`${pick.labelOf(n)}, ${range}`}
              accessibilityState={{ selected: pick.chosen === n }}
              onPress={() => pick.onPick(n)}
              style={({ pressed }) => [row, { opacity: pressed ? 0.7 : 1 }]}
            >
              {content}
            </Pressable>
          ) : (
            <View
              key={n}
              accessible
              accessibilityLabel={`Manzil ${n}, ${range}`}
              style={row}
            >
              {content}
            </View>
          );
        })}
      </View>
    </StarField>
  );
}

export function KhatmStars({
  length,
  names,
  ...rest
}: StarsProps & { length: KhatmLength; names: Map<number, string> }) {
  return length === MANZIL_DAYS ? (
    <ManzilStars names={names} {...rest} />
  ) : (
    <JuzStars length={length} {...rest} />
  );
}
