/** The Khatm cell whose actions show: the one tapped, else today's. */
export function openCell(
  chosen: number | null | undefined,
  todayCell: number | null
): number | null {
  return chosen === undefined ? todayCell : chosen;
}
