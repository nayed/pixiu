// Plain-text descriptions of the pet, for the log, the toolbar tooltip, the backup page, and the
// debug page.

import { RULES } from "./config";
import type { PetEvent } from "./engine";
import type { PetView } from "./view";

export function describeEvent(event: PetEvent): string {
  switch (event.type) {
    case "ate":
      if (event.points === 0) return "Ate a little";
      return `Ate ${event.points}% of ${event.of === "week" ? "the week" : "a session"}`;
    case "hatched":
      return `Hatched, ${event.family}`;
    case "birthday":
      if (event.adult) {
        const { variant, shape } = event.adult;
        return `Birthday: now age ${event.age}, a ${variant} adult, shape ${shape.toUpperCase()}`;
      }
      return `Birthday: now age ${event.age}`;
    case "ran-away":
      return "Ran away";
    case "came-back":
      return "Came back";
  }
}

export function describeView(view: PetView): string {
  const blind = view.unreachable ? ` (can't reach Claude: ${view.unreachable})` : "";
  if (view.kind === "egg") {
    return `Egg, warmth ${view.warmth} of ${RULES.hatchWarmth}, crack: ${view.crack}${blind}`;
  }
  const who = `${view.name ?? "Unnamed"}, ${view.stage}, age ${view.age}`;
  return view.kind === "ran-away" ? `${who}, ran away${blind}` : `${who}, ${view.mood}${blind}`;
}
