// The habit counts, in words for the debug page, and the adult variant they pick
// (docs/ADULT-VARIANTS.md). The thresholds in RULES are placeholders until real counts set them.

import { RULES } from "./config";
import type { Variant } from "./form";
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

/**
 * The adult a pet grows into, from its child and teen years. A variant qualifies when its rate
 * per week seen reaches its threshold. If both do, the one furthest above its threshold, as a
 * ratio, wins, and the feaster on a tie. If neither does, or too few weeks were seen, the pet is
 * steady.
 */
export function pickVariant(habits: HabitCounts): Variant {
  const { stuffedNaps, hungrySpells, weeksSeen } = habits;
  if (weeksSeen < RULES.variantMinWeeks) return "steady";
  const feaster = stuffedNaps / weeksSeen / RULES.feasterNapsPerWeek;
  const wild = hungrySpells / weeksSeen / RULES.wildSpellsPerWeek;
  if (feaster < 1 && wild < 1) return "steady";
  return feaster >= wild ? "feaster" : "wild";
}
