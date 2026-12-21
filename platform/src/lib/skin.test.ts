import { describe, expect, test } from "bun:test";
import {
  DEFAULT_SKIN,
  SKIN_LABELS,
  SKINS,
  THEME_COLOR,
  THEME_COLORS,
  isSkin,
  resolveSkin,
  themeColorOf,
} from "./skin";

describe("skin", () => {
  test("Frosted Light and Celestial Atlas are the active Wave 1 skins", () => {
    expect(SKINS).toEqual(["frosted", "atlas"]);
    expect(DEFAULT_SKIN).toBe("frosted");
    expect(SKIN_LABELS).toEqual({
      frosted: "Frosted Light",
      atlas: "Celestial Atlas",
    });
    expect(isSkin("frosted")).toBe(true);
    expect(isSkin("atlas")).toBe(true);
    expect(isSkin("D")).toBe(false);
    expect(isSkin("A")).toBe(false);
    expect(isSkin("B")).toBe(false);
    expect(isSkin("C")).toBe(false);
  });

  test("legacy and unknown stored theme values resolve to Frosted Light", () => {
    for (const value of ["A", "B", "C", "D", "", null, undefined, "unknown", 42]) {
      expect(resolveSkin(value)).toBe("frosted");
    }
    expect(resolveSkin("atlas")).toBe("atlas");
    expect(resolveSkin("frosted")).toBe("frosted");
  });

  test("theme colors match each skin sky fallback", () => {
    expect(THEME_COLOR).toBe("#324B6D");
    expect(THEME_COLORS).toEqual({ frosted: "#324B6D", atlas: "#101B2B" });
    expect(themeColorOf("frosted")).toBe("#324B6D");
    expect(themeColorOf("atlas")).toBe("#101B2B");
  });
});
