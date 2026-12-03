import { describe, expect, it } from "vitest";
import { rulerLevel } from "./ruler";

describe("rulerLevel", () => {
  it.each([
    [0, "green"],
    [24, "green"],
    [24.6, "blue"],
    [25, "blue"],
    [74, "blue"],
    [75, "yellow"],
    [89, "yellow"],
    [90, "red"],
    [100, "red"],
    [130, "red"],
  ] as const)("colors %d%% %s", (percent, level) => {
    expect(rulerLevel(percent)).toBe(level);
  });
});
