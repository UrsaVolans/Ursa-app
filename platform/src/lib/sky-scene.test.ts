import { expect, test } from "bun:test";
import { GUST_S, SCENES, auroraAt, breeze, nextGust, seeded, stemStep } from "./sky-scene";

test("the aurora is brightest over the dawn and moves with time", () => {
  const a = SCENES.today.aurora;
  expect(auroraAt(a, a.x, 0, 0).light).toBeGreaterThan(auroraAt(a, 20, 0, 0).light * 2);
  expect(auroraAt(a, 200, 0, 0).y).not.toBeCloseTo(auroraAt(a, 200, 8, 0).y, 1);
  for (let x = 0; x < 390; x += 10) expect(auroraAt(a, x, 3, 1).light).toBeLessThanOrEqual(1);
});

test("a breeze starts and ends at rest, reaches far plants later", () => {
  expect(breeze(-1, 0)).toBe(0);
  expect(breeze(0, 0)).toBeCloseTo(0);
  expect(breeze(GUST_S, 0.68)).toBeCloseTo(0);
  expect(breeze(2.45, 0)).toBeCloseTo(-1);
  expect(breeze(1, 0.68)).toBeGreaterThan(breeze(1, 0));
  expect(nextGust(100, 0)).toBe(120);
  expect(nextGust(100, 1)).toBe(138);
});

test("one stem of Today stands in front of the glass, three behind it", () => {
  const tints = SCENES.today.plants.map((p) => p.tint);
  expect(tints).toEqual(["mid", "far", "near", "front"]);
  const [, , near, front] = SCENES.today.plants;
  expect(front!.y).toBeGreaterThan(near!.y);
});

test("the nearest stem follows the panel, stays within its limit and settles", () => {
  let s = stemStep({ bend: 0, push: 0 }, 5000, 0.03);
  expect(s.bend).toBeGreaterThan(0);
  expect(s.push).toBeLessThanOrEqual(8);
  for (let i = 0; i < 120; i++) s = stemStep(s, 0, 0.03);
  expect(s).toEqual({ bend: 0, push: 0 });
});

test("seeded numbers repeat", () => {
  const a = seeded(7);
  const b = seeded(7);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});
