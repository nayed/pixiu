// How full a usage percent is, as one of the ruler's four colors. Shared by the popup's
// weekly ruler and the toolbar badge, so the two always agree.

export type RulerLevel = "green" | "blue" | "yellow" | "red";

/** Green with plenty left, blue in the middle, yellow from 75%, red from 90%. */
const LEVELS: [from: number, level: RulerLevel][] = [
  [90, "red"],
  [75, "yellow"],
  [25, "blue"],
  [0, "green"],
];

/** The ruler color for a percent, rounded first so it matches the number shown. */
export function rulerLevel(percent: number): RulerLevel {
  const shown = Math.round(percent);
  return LEVELS.find(([from]) => shown >= from)?.[1] ?? "green";
}
