import { describe, expect, it } from "vitest";
import colors from "../sprites/color-families.json";
import { FAMILIES, lookOf, rollFamily, rollShape, STEADY_A } from "./form";

describe("rollFamily", () => {
  it("knows the four families, whose shares add up to every egg", () => {
    expect(FAMILIES).toEqual(["jade", "azure", "violet", "rose"]);
    const shares = FAMILIES.map((family) => colors.families[family].share);
    expect(shares).toEqual([40, 20, 20, 20]);
  });

  it.each([
    [0, "jade"],
    [0.399, "jade"],
    [0.4, "azure"],
    [0.6, "violet"],
    [0.8, "rose"],
    [0.9999, "rose"],
    // Past either end of the range: the nearest end, not the fallback.
    [1, "rose"],
    [-0.5, "jade"],
  ])("turns a roll of %s into %s", (roll, family) => {
    expect(rollFamily(() => roll)).toBe(family);
  });
});

describe("rollShape", () => {
  it.each([
    [0, "a"],
    [0.34, "b"],
    [0.67, "c"],
    [0.9999, "c"],
    [1, "c"],
    [-0.5, "a"],
  ])("turns a roll of %s into shape %s", (roll, shape) => {
    expect(rollShape(() => roll)).toBe(shape);
  });
});

describe("lookOf", () => {
  it("keeps the family and form on record", () => {
    const adult = { variant: "wild", shape: "b" } as const;
    expect(lookOf({ family: "violet", adult })).toEqual({ family: "violet", adult });
  });

  it("draws a pet with nothing on record as jade and Steady A", () => {
    expect(lookOf({ family: null, adult: null })).toEqual({ family: "jade", adult: STEADY_A });
  });

  it("draws a family or form only a newer build knows as jade and Steady A", () => {
    const newer = { family: "amber", adult: { variant: "sleepy", shape: "d" } } as never;
    expect(lookOf(newer)).toEqual({ family: "jade", adult: STEADY_A });
  });

  it("draws a pet from a newer build that dropped or reshaped the fields as jade and Steady A", () => {
    expect(lookOf({} as never)).toEqual({ family: "jade", adult: STEADY_A });
    expect(lookOf({ family: 3, adult: "wild" } as never)).toEqual({
      family: "jade",
      adult: STEADY_A,
    });
    // The family it knows is kept when only the form is missing.
    expect(lookOf({ family: "rose" } as never)).toEqual({ family: "rose", adult: STEADY_A });
  });
});
