import { describe, expect, test } from "bun:test";
import { PLATES, plateOf } from "./project-plate";

describe("plate of a project", () => {
  test("is always the same for one project", () => {
    expect(plateOf("seed-project-garden")).toBe(plateOf("seed-project-garden"));
  });

  test("uses every drawing about equally", () => {
    const seen = new Map<number, number>();
    for (let i = 0; i < 400; i++) {
      const n = plateOf(`project-${i}`);
      seen.set(n, (seen.get(n) ?? 0) + 1);
    }
    expect([...seen.keys()].sort()).toEqual([1, 2, 3, 4]);
    for (const n of seen.values()) expect(n).toBeGreaterThan((400 / PLATES) * 0.6);
  });
});
