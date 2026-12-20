import { space } from "../../theme";

/** The large heading at the top of a page. Pair with
 *  maxFontSizeMultiplier={HEADING_MAX_SCALE}. */
export const pageHeading = {
  fontSize: 30,
  letterSpacing: -0.6,
  lineHeight: 36,
} as const;
export const HEADING_MAX_SCALE = 1.6;

/** A main button with word actions after it; they wrap at large text. */
export const actionRow = {
  alignItems: "center",
  columnGap: 10,
  flexDirection: "row",
  flexWrap: "wrap",
  rowGap: space.sm,
} as const;

/** A word action at the right edge of the page. */
export const wordAtEdge = { marginRight: -5 } as const;

/** Word actions on their own, their words in line with the page's edge. */
export const wordActions = {
  alignItems: "flex-start",
  marginLeft: -5,
} as const;
