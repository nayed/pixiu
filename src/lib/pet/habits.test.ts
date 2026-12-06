import { describe, expect, it } from "vitest";
import { describeHabits, perWeek, pickVariant } from "./habits";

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

// With the placeholder thresholds: 3 stuffed naps or 5 hungry spells a week.
describe("pickVariant", () => {
  it("makes a pet steady when neither habit stands out", () => {
    expect(pickVariant({ stuffedNaps: 5, hungrySpells: 9, weeksSeen: 2 })).toBe("steady");
  });

  it("makes a feaster or a wild adult at its threshold", () => {
    expect(pickVariant({ stuffedNaps: 6, hungrySpells: 0, weeksSeen: 2 })).toBe("feaster");
    expect(pickVariant({ stuffedNaps: 0, hungrySpells: 10, weeksSeen: 2 })).toBe("wild");
  });

  it("picks the habit furthest above its threshold when both qualify", () => {
    // 4 naps a week is 1.33 times its threshold; 10 spells a week is twice its threshold.
    expect(pickVariant({ stuffedNaps: 8, hungrySpells: 20, weeksSeen: 2 })).toBe("wild");
    expect(pickVariant({ stuffedNaps: 12, hungrySpells: 10, weeksSeen: 2 })).toBe("feaster");
    // A tie goes to the feaster.
    expect(pickVariant({ stuffedNaps: 6, hungrySpells: 10, weeksSeen: 2 })).toBe("feaster");
  });

  it("makes a pet steady with fewer than 2 weeks seen, however it ate", () => {
    expect(pickVariant({ stuffedNaps: 30, hungrySpells: 0, weeksSeen: 1 })).toBe("steady");
    expect(pickVariant({ stuffedNaps: 30, hungrySpells: 0, weeksSeen: 0 })).toBe("steady");
  });
});
