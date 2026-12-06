// What a pet looks like for life: the color family it hatched in and, once grown, its adult
// variant and shape (docs/COLOR-FAMILIES.md, docs/ADULT-VARIANTS.md).

import colors from "../sprites/color-families.json";

export type Family = keyof typeof colors.families;
/** Every family, in the order of color-families.json. */
export const FAMILIES = Object.keys(colors.families) as Family[];
/** Pixiu's own color, and the family of every pet that hatched before families. */
export const FIRST_FAMILY: Family = "jade";

export const VARIANTS = ["steady", "feaster", "wild"] as const;
export type Variant = (typeof VARIANTS)[number];

export const SHAPES = ["a", "b", "c"] as const;
export type Shape = (typeof SHAPES)[number];

/** The adult's form, picked on the birthday that makes the pet an adult and kept for life. */
export type AdultForm = { variant: Variant; shape: Shape };

/** Today's adult, and the form of every pet that grew up before variants. */
export const STEADY_A: AdultForm = { variant: "steady", shape: "a" };

/** A number from 0 up to 1, as Math.random gives. The engine takes one so tests can fix it. */
export type Dice = () => number;

/** The family of a pet that is hatching, weighted by each family's share of eggs. */
export function rollFamily(dice: Dice): Family {
  const total = FAMILIES.reduce((sum, family) => sum + colors.families[family].share, 0);
  let roll = dice() * total;
  for (const family of FAMILIES) {
    roll -= colors.families[family].share;
    if (roll < 0) return family;
  }
  return FIRST_FAMILY;
}

/** The adult's shape: one in three each (ADULT-VARIANTS.md, The nine shapes). */
export function rollShape(dice: Dice): Shape {
  return SHAPES[Math.floor(dice() * SHAPES.length)] ?? "a";
}

/** How a hatched pet is drawn: its color family and, once grown, its adult form. */
export type Look = { family: Family; adult: AdultForm };

/**
 * A pet's look. Where nothing is on record, it is jade and Steady A, as every pet was before
 * families and variants. So is a family or form this build doesn't know, as from a newer build
 * that added one: it has no colors or drawings for it here.
 */
export function lookOf(pet: { family: Family | null; adult: AdultForm | null }): Look {
  const { family, adult } = pet;
  const known = (list: readonly string[], value: string) => list.includes(value);
  return {
    family: family !== null && known(FAMILIES, family) ? family : FIRST_FAMILY,
    adult:
      adult !== null && known(VARIANTS, adult.variant) && known(SHAPES, adult.shape)
        ? adult
        : STEADY_A,
  };
}
