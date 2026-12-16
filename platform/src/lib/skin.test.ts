import { describe, expect, test } from "bun:test";
import { DEFAULT_SKIN, isSkin, resolveSkin, SKINS, THEME_COLOR, themeColorOf } from "./skin";

describe("skin", () => {
  test("Night Glass (D) is the sole active skin", () => {
    expect(SKINS).toEqual(["D"]);
    expect(DEFAULT_SKIN).toBe("D");
    expect(isSkin("D")).toBe(true);
    expect(isSkin("A")).toBe(false);
    expect(isSkin("B")).toBe(false);
    expect(isSkin("C")).toBe(false);
  });

  test("legacy and unknown stored theme values resolve to Night Glass (D)", () => {
    for (const value of ["A", "B", "C", "D", "", null, undefined, "unknown", 42]) {
      expect(resolveSkin(value)).toBe("D");
    }
  });

  test("theme color matches Night Glass sky fallback", () => {
    expect(THEME_COLOR).toBe("#0A0D1A");
    expect(themeColorOf("D")).toBe("#0A0D1A");
  });
});
