import { describe, expect, it } from "vitest";
import { describeHabits, perWeek } from "./habits";

describe("describeHabits", () => {
  it("gives the counts alone before a week has been seen", () => {
    expect(describeHabits({ stuffedNaps: 1, hungrySpells: 0, weeksSeen: 0 })).toBe(
      "1 stuffed nap and 0 hungry spells over 0 completed weeks",
    );
  });

  it("adds the rates once a week has been seen", () => {
    expect(describeHabits({ stuffedNaps: 5, hungrySpells: 7, weeksSeen: 3 })).toBe(
      "5 stuffed naps and 7 hungry spells over 3 completed weeks: 1.7 and 2.3 a week",
    );
  });
});

describe("perWeek", () => {
  it("rounds to one decimal place", () => {
    expect(perWeek(2, 3)).toBe(0.7);
    expect(perWeek(2, 0)).toBeNull();
  });
});
