// The habit counts in words, for the debug page. The thresholds that turn them into an adult
// variant are not set yet; these numbers are what will set them (docs/ADULT-VARIANTS.md).

import type { Habits } from "./state";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** A count per week seen, to one decimal place, or null before a week has been seen. */
export function perWeek(count: number, weeksSeen: number): number | null {
  return weeksSeen === 0 ? null : Math.round((count / weeksSeen) * 10) / 10;
}

/** The counts, without the bookkeeping that keeps them right. */
export type HabitCounts = Pick<Habits, "stuffedNaps" | "hungrySpells" | "weeksSeen">;

export function describeHabits(habits: HabitCounts): string {
  const { stuffedNaps, hungrySpells, weeksSeen } = habits;
  const counts = `${plural(stuffedNaps, "stuffed nap")} and ${plural(hungrySpells, "hungry spell")} over ${plural(weeksSeen, "completed week")}`;
  const naps = perWeek(stuffedNaps, weeksSeen);
  const spells = perWeek(hungrySpells, weeksSeen);
  if (naps === null || spells === null) return counts;
  return `${counts}: ${naps} and ${spells} a week`;
}
