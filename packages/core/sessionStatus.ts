/** What a theme session's row says about your progress, the same on web and
 *  Android: "Step 2 of 3" once begun, "Last step" on the final step (so it
 *  never reads as finished), "Done" when finished, and nothing before you begin (every theme is 2 or 3
 *  steps, so the length told nobody anything). */
export type SessionStatusKind = "done" | "progress" | "new";

export function sessionStatusText(
  kind: SessionStatusKind,
  step: number | null,
  stepCount: number
): string {
  if (kind === "done") {
    return "Done";
  }
  if (kind === "progress" && stepCount > 0) {
    const at = Math.min(Math.max(step ?? 0, 0), stepCount - 1) + 1;
    return at === stepCount && stepCount > 1
      ? "Last step"
      : `Step ${at} of ${stepCount}`;
  }
  return "";
}
