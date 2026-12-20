/** Room kept under a focused text box, enough for the button below it. */
export const ROOM_BELOW = 96;

/** How far to scroll so a text box and the room below it clear the keyboard.
 *  Zero when it already does, or when the box is too tall to fit: then iOS has
 *  already brought the typing cursor into view, and that matters more. While
 *  typing, `grown` keeps pace with the new line instead, at any height. */
export function revealDistance({
  fieldTop,
  fieldHeight,
  grown,
  viewTop,
  keyboardTop,
}: {
  fieldTop: number;
  fieldHeight: number;
  grown?: number;
  viewTop: number;
  keyboardTop: number;
}): number {
  const hidden = fieldTop + fieldHeight + ROOM_BELOW - keyboardTop;
  if (grown !== undefined) {
    return Math.max(0, Math.min(hidden, grown));
  }
  const spaceAbove = fieldTop - viewTop;
  return hidden > 0 && hidden <= spaceAbove ? hidden : 0;
}
