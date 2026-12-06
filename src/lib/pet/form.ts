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
