import { describe, expect, it } from "vitest";
import { lockedLabel } from "./lockedLabel";

describe("lockedLabel", () => {
  it.each([
    { count: 1, expected: "1 more unlocks after Day Release" },
    { count: 2, expected: "2 more unlock after Day Release" },
    { count: 4, expected: "4 more unlock after Day Release" },
  ])("count $count", ({ count, expected }) => {
    expect(lockedLabel(count, "Day Release")).toBe(expected);
  });

  it.each([
    { count: 1, expected: "1 more counts toward it after Day Release" },
    { count: 3, expected: "3 more count toward it after Day Release" },
  ])("counting toward a trophy, count $count", ({ count, expected }) => {
    expect(lockedLabel(count, "Day Release", "counts")).toBe(expected);
  });
});
