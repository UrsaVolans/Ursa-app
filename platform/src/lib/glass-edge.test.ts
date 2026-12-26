import { expect, test } from "bun:test";
import { bendAt, drawEdge, edgeMap, rimAt } from "./glass-edge";

test("the rim is a straight line between two round corners", () => {
  expect(rimAt(200, 4, 400, 26)).toEqual({ depth: 4, nx: 0, ny: 1 });
  // On the arc the distance is measured to the corner's own circle and points to its middle
  const left = rimAt(26 - 26 * Math.SQRT1_2, 26 - 26 * Math.SQRT1_2, 400, 26);
  expect(left.depth).toBeCloseTo(0, 5);
  expect(left.nx).toBeCloseTo(Math.SQRT1_2, 5);
  expect(left.ny).toBeCloseTo(Math.SQRT1_2, 5);
  // The other corner is its mirror image
  const right = rimAt(400 - (26 - 26 * Math.SQRT1_2), 26 - 26 * Math.SQRT1_2, 400, 26);
  expect(right.nx).toBeCloseTo(-left.nx, 5);
  expect(rimAt(0, 0, 400, 26).depth).toBeLessThan(0);
});

test("the glass bends most at the rim and not at all where the strip ends", () => {
  expect(bendAt(0)).toBe(34);
  expect(bendAt(5)).toBeLessThan(bendAt(1));
  expect(bendAt(10)).toBe(0);
  expect(bendAt(40)).toBe(0);
});

test("the strip is brightest at the source and nothing is drawn outside the rim", () => {
  const map = edgeMap(100, 30, 26, 1, 0.8);
  const row = (x: number) => map.at.indexOf(x);
  expect(row(0)).toBe(-1);
  expect(map.light[row(70)]!).toBeGreaterThan(map.light[row(30)]!);
  expect(Math.max(...map.at)).toBeLessThan(map.w * map.h);
});

test("the strip shows the picture below the rim and follows the panel", () => {
  // Upper half black, lower half white: 40 px of the screen in each direction
  const lake = { w: 40, h: 40, size: 1, data: new Uint8ClampedArray(40 * 40 * 4) };
  lake.data.fill(255, 20 * 40 * 4);
  const map = edgeMap(40, 12, 0, 1, 0);
  const paint = (top: number) => {
    const out = new Uint8ClampedArray(map.w * map.h * 4);
    drawEdge(map, lake, 0, top, out);
    return out;
  };
  // The far end of the strip looks straight through, its rim looks down into the white half
  const middle = (out: Uint8ClampedArray, y: number) => out[(y * 40 + 38) * 4]!;
  expect(middle(paint(0), 0)).toBeGreaterThan(200);
  expect(middle(paint(0), 9)).toBeLessThan(20);
  expect(middle(paint(20), 9)).toBeGreaterThan(200);
});

test("the list edge samples 18 px inside and ends at 6 px, including the corners", () => {
  expect(bendAt(0, "list")).toBe(18);
  expect(bendAt(3, "list")).toBe(4.5);
  expect(bendAt(6, "list")).toBe(0);
  const map = edgeMap(390, 30, 26, 1, 0.5225, "list");
  expect(map.at.indexOf(0)).toBe(-1);
  expect(map.at.indexOf(389)).toBe(-1);
  expect(map.at.indexOf(390 * 6 + 195)).toBe(-1);
  const i = map.at.indexOf(203);
  expect(map.light[i]).toBe(Math.max(...map.light));
  expect(map.y[i]).toBeCloseTo(0.5 + bendAt(0.5, "list"));
  expect(map.light[i]!).toBeGreaterThan(map.light[map.at.indexOf(60)]!);
});
