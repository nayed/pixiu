import { describe, expect, it } from "vitest";
import colors from "../sprites/color-families.json";
import { FAMILIES, rollFamily, rollShape } from "./form";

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
  ])("turns a roll of %s into shape %s", (roll, shape) => {
    expect(rollShape(() => roll)).toBe(shape);
  });
});
