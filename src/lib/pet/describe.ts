// Plain-text descriptions of the pet, for the log, the toolbar tooltip, the backup page, and the
// debug page, and the words the popup uses to name and describe it.

import { RULES } from "./config";
import type { PetEvent } from "./engine";
import type { Family, Look, Shape, Variant } from "./form";
import type { PetView, Stage } from "./view";

const FAMILY_WORDS: Record<Family, string> = {
  jade: "jade green",
  azure: "azure blue",
  violet: "violet",
  rose: "rose pink",
};

/** The tone each variant gives the color, in words. The steady adult keeps the color it hatched in. */
const TONE_WORDS: Record<Variant, string> = { feaster: "pale ", steady: "", wild: "bright " };

/** The pet's color in words, in the tone of its stage and form: "bright azure blue". */
export function colorWords(stage: Stage, look: Look): string {
  const tone = stage === "adult" ? TONE_WORDS[look.adult.variant] : "";
  return `${tone}${FAMILY_WORDS[look.family]}`;
}

const ADULT_NAMES: Record<Variant, string> = {
  feaster: "feaster",
  steady: "adult",
  wild: "wild adult",
};

/**
 * The stage as the pet's text names it: an adult by its variant, "a wild adult". The steady one
 * is just an adult. The shape is seen, never named.
 */
export function stageName(stage: Stage, look: Look): string {
  return stage === "adult" ? ADULT_NAMES[look.adult.variant] : stage;
}

/** "a" or "an" before a word. */
export function withArticle(word: string): string {
  return `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`;
}

/** What each adult form looks like, for screen readers, given the pet's color. */
const ADULT_SHAPES: Record<`${Variant}-${Shape}`, (color: string) => string> = {
  "steady-a": (color) => `a broad ${color} pet with big curved horns and a pale chest`,
  "steady-b": (color) =>
    `a broad ${color} pet with wide horns lying flat across its head and a pale chest`,
  "steady-c": (color) => `a broad ${color} pet with tall upright horns and a pale chest`,
  "feaster-a": (color) =>
    `a round ${color} pet sitting low with its belly to the ground, with short horns`,
  "feaster-b": (color) => `a very round ${color} pet with heavy-lidded eyes and tiny horns`,
  "feaster-c": (color) => `a pear-shaped ${color} pet with a wide body and a big pale belly`,
  "wild-a": (color) =>
    `a scruffy ${color} pet with a spiky tuft, one chipped horn and its legs apart`,
  "wild-b": (color) => `a ragged ${color} pet with rough fur, swept-back horns and claws`,
  "wild-c": (color) =>
    `a ${color} pet with one horn snapped off, two stripes on its brow and a wide stance`,
};

/** An adult in words, its color and its shape: "a ragged bright violet pet with rough fur...". */
export function describeAdult(look: Look): string {
  const { variant, shape } = look.adult;
  return ADULT_SHAPES[`${variant}-${shape}`](colorWords("adult", look));
}

/**
 * The pet for screen readers: who it is and what it looks like, its color and shape included.
 * The popup and the overlay both label the pet with it.
 */
export function describePet(name: string, stage: Stage, look: Look): string {
  const color = colorWords(stage, look);
  switch (stage) {
    case "baby":
      return `${name} as a baby, a small ${color} pet wearing a piece of eggshell`;
    case "child":
      return `${name}, a ${color} pixel-art pet with two small horns`;
    case "teen":
      return `${name} as a teen, a taller ${color} pet with long horns and a tuft of hair`;
    case "adult":
      return `${name} as ${withArticle(stageName(stage, look))}, ${describeAdult(look)}`;
  }
}

export function describeEvent(event: PetEvent): string {
  switch (event.type) {
    case "ate":
      if (event.points === 0) return "Ate a little";
      return `Ate ${event.points}% of ${event.of === "week" ? "the week" : "a session"}`;
    case "hatched":
      return `Hatched, ${event.family}`;
    case "birthday":
      if (event.adult) {
        // Named as the tooltip names it, "a feaster", and the shape by its letter for the log.
        const { variant, shape } = event.adult;
        const adult = withArticle(ADULT_NAMES[variant]);
        return `Birthday: now age ${event.age}, ${adult}, shape ${shape.toUpperCase()}`;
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
  const who = `${view.name ?? "Unnamed"}, ${stageName(view.stage, view.look)}, age ${view.age}`;
  return view.kind === "ran-away" ? `${who}, ran away${blind}` : `${who}, ${view.mood}${blind}`;
}
