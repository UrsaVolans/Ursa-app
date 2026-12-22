import { describe, expect, test } from "bun:test";
import { ENERGY_STOPS, MOOD_WORDS, formatEnergy, isMoodWord, normalizeEnergy } from "./day-state";

describe("day state (#537)", () => {
  test("validates calm mood words", () => {
    for (const word of MOOD_WORDS) expect(isMoodWord(word)).toBe(true);
    expect(isMoodWord("Great")).toBe(false);
    expect(isMoodWord("")).toBe(false);
    expect(isMoodWord(null)).toBe(false);
  });

  test("validates 1–10 energy stops", () => {
    expect(ENERGY_STOPS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(normalizeEnergy(1)).toBe(1);
    expect(normalizeEnergy(10)).toBe(10);
    expect(normalizeEnergy(0)).toBeNull();
    expect(normalizeEnergy(11)).toBeNull();
    expect(normalizeEnergy(5.5)).toBeNull();
    expect(normalizeEnergy("7")).toBeNull();
  });

  test("formats energy caption", () => {
    expect(formatEnergy(7)).toBe("Energy  7 / 10");
    expect(formatEnergy(null)).toBe("");
  });
});
