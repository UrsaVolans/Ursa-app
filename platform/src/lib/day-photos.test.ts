import { describe, expect, test } from "bun:test";
import { dayPhotoChange, dayPhotoIdOf, dayPhotoMap, shouldRetireDiaryRow } from "./day-photos";

describe("day photos", () => {
  const entries = [
    { day: "2026-12-10", photoId: "p1", deletedAt: null },
    { day: "2026-12-11", photoId: null, deletedAt: null },
    { day: "2026-12-12", photoId: "p2", deletedAt: new Date("2026-12-13T00:00:00Z") },
    { day: "2026-12-13", photoId: "p3", deletedAt: null },
  ];

  test("dayPhotoMap returns only non-deleted days with a photoId", () => {
    const map = dayPhotoMap(entries);
    expect([...map.entries()]).toEqual([
      ["2026-12-10", "p1"],
      ["2026-12-13", "p3"],
    ]);
  });

  test("dayPhotoIdOf resolves active photoId or null", () => {
    expect(dayPhotoIdOf(entries, "2026-12-10")).toBe("p1");
    expect(dayPhotoIdOf(entries, "2026-12-11")).toBeNull();
    expect(dayPhotoIdOf(entries, "2026-12-12")).toBeNull();
    expect(dayPhotoIdOf(entries, "2026-12-14")).toBeNull();
  });

  test("dayPhotoChange retires previous photo only when replaced or cleared", () => {
    expect(dayPhotoChange(null, "p1")).toEqual({ photoId: "p1", retiredPhotoId: null });
    expect(dayPhotoChange("p1", "p1")).toEqual({ photoId: "p1", retiredPhotoId: null });
    expect(dayPhotoChange("p1", "p2")).toEqual({ photoId: "p2", retiredPhotoId: "p1" });
    expect(dayPhotoChange("p1", null)).toEqual({ photoId: null, retiredPhotoId: "p1" });
    expect(dayPhotoChange(null, null)).toEqual({ photoId: null, retiredPhotoId: null });
  });

  test("shouldRetireDiaryRow detects standalone photo rows with no diary content", () => {
    const empty = { text: "", mood: null, moodLabel: null, energy: null, fav: false };
    expect(shouldRetireDiaryRow(empty)).toBe(true);
    expect(shouldRetireDiaryRow({ ...empty, text: "   " })).toBe(true);
    expect(shouldRetireDiaryRow({ ...empty, text: "Good day" })).toBe(false);
    expect(shouldRetireDiaryRow({ ...empty, mood: 4 })).toBe(false);
    expect(shouldRetireDiaryRow({ ...empty, fav: true })).toBe(false);
    // Day state of Today (#690)
    expect(shouldRetireDiaryRow({ ...empty, moodLabel: "Calm" })).toBe(false);
    expect(shouldRetireDiaryRow({ ...empty, energy: 7 })).toBe(false);
  });
});
