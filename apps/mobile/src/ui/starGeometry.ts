// Paths for the star design: eight-pointed stars, the small diamonds between
// them and the cartouche button.
const POINTS = 16;
/** Inner to outer radius of two squares laid over each other. */
const INNER = 0.7654;

export function starPath(cx: number, cy: number, r: number): string {
  const corners = Array.from({ length: POINTS }, (_, k) => {
    const reach = k % 2 ? r * INNER : r;
    const angle = (k * Math.PI) / 8;
    const x = cx + reach * Math.cos(angle);
    const y = cy + reach * Math.sin(angle);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  return `M${corners.join("L")}Z`;
}

export function gemPath(x: number, y: number, r: number): string {
  return `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`;
}

/** The left end of the button, in a box 32 wide and 38 high. The right end is
 *  this one turned round. */
export const CARTOUCHE_END = {
  edge: "M32 0.6H28Q19 0.6 18 9Q16 14 1 19Q16 24 18 29Q19 37.4 28 37.4H32",
  fill: "M32 0H28Q19 0 18 9Q16 14 0 19Q16 24 18 29Q19 38 28 38H32Z",
  height: 38,
  line: "M32 5.5H31Q24 5.5 23 12Q21 15 11 19Q21 23 23 26Q24 32.5 31 32.5H32",
  width: 32,
} as const;
