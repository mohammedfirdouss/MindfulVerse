// Which passage of the surah a circle has reached: blue up to it, gold on it.
// The words under the stars say the same, so screen readers skip the stars.
import { View } from "react-native";

import { space } from "../../theme";
import { Star, StarField, useBleedWidth } from "../../ui";
import { passageRows } from "./circleModel";
import type { PassagePlace } from "./circleModel";

const MAX_CELL = 88;
const WIDE = 640;
const PAD = 2;

function toneOf(n: number, reached: number) {
  if (n === reached) {
    return "today";
  }
  return n < reached ? "done" : "todo";
}

export function PassageStars({ place }: { place: PassagePlace }) {
  const { width, onLayout } = useBleedWidth();
  const perRow = width >= WIDE ? 10 : 6;
  const cell = Math.min(width / perRow, MAX_CELL);
  // A short row starts under the words; a full one goes edge to edge.
  const left =
    place.total < perRow ? space.lg - 2 : (width - cell * perRow) / 2;
  const rows = passageRows(place, perRow);
  const gems = rows.slice(1).flatMap((row, r) =>
    Array.from({ length: row.length + 1 }, (_, i) => ({
      x: left + i * cell,
      y: PAD + (r + 1) * cell,
    }))
  );
  return (
    <StarField
      gems={gems}
      height={rows.length * cell + PAD * 2}
      width={width}
      onLayout={onLayout}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ left, position: "absolute", top: PAD }}
      >
        {rows.map((row) => (
          <View key={row[0]} style={{ flexDirection: "row" }}>
            {row.map((n) => (
              <Star
                key={n}
                label={n}
                size={cell}
                tone={toneOf(n, place.number)}
              />
            ))}
          </View>
        ))}
      </View>
    </StarField>
  );
}
