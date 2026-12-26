import { describe, expect, test } from "bun:test";
import { FLICK, fingerSpeed, glide, glideFrames, stretch } from "./glide";

const places = (g: ReturnType<typeof glide>) => Array.from({ length: g.ms + 1 }, (_, t) => g.at(t));

describe("glide", () => {
  test("any way looks finished after about 320 ms", () => {
    for (const way of [120, 260, 700]) {
      const g = glide(0, way);
      expect(g.at(320) / way).toBeGreaterThan(0.985);
      expect(g.at(150) / way).toBeLessThan(0.9);
    }
  });

  test("starts at rest: no jump in the first frame after a tap", () => {
    const g = glide(0, 600);
    expect(g.at(0)).toBe(0);
    expect(g.at(8) / 600).toBeLessThan(0.02);
    expect(g.speedAt(0)).toBeCloseTo(0);
  });

  test("goes on with the speed of the finger", () => {
    for (const speed of [0.1, 0.6, 1.5, 4]) {
      const g = glide(100, 300, speed);
      expect((g.at(1) - g.at(0)) / 1).toBeCloseTo(speed, 1);
      expect(g.speedAt(0)).toBeCloseTo(speed);
    }
  });

  test("never passes its goal, however strong the throw", () => {
    for (const speed of [0, 0.5, 3, 12, 60]) {
      const down = places(glide(40, 300, speed));
      expect(Math.max(...down)).toBeLessThanOrEqual(300);
      expect(down).toEqual([...down].sort((a, b) => a - b));
      expect(Math.min(...places(glide(260, 0, -speed)))).toBeGreaterThanOrEqual(0);
    }
  });

  test("ends in time from any place at any speed", () => {
    for (let from = -30; from <= 700; from += 7.3)
      for (let speed = -9; speed <= 9; speed += 0.173)
        for (const to of [0, 260, 735]) {
          const g = glide(from, to, speed);
          expect(g.ms).toBeLessThanOrEqual(900);
          expect(Number.isFinite(g.at(g.ms / 2))).toBe(true);
        }
  });

  test("a throw arrives sooner than a movement from rest", () => {
    expect(glide(200, 300, 4).ms).toBeLessThan(glide(200, 300).ms);
  });

  test("turned back on its way, first loses its speed and then returns", () => {
    const g = glide(100, 0, 1);
    expect(g.at(10)).toBeGreaterThan(100);
    expect(Math.max(...places(g))).toBeLessThan(125);
    expect(g.at(g.ms)).toBe(0);
    expect(g.ms).toBeLessThan(700);
  });

  test("speedAt is the slope of the way", () => {
    const g = glide(0, 300, 0.4);
    for (const t of [20, 80, 200])
      expect(g.speedAt(t)).toBeCloseTo((g.at(t + 0.5) - g.at(t - 0.5)) / 1, 2);
  });

  test("nowhere to go: ends at once", () => {
    expect(glide(50, 50).ms).toBe(0);
    expect(glide(50, 50).at(0)).toBe(50);
  });

  test("frames begin and end at the ends of the way", () => {
    const g = glide(0, 500);
    const frames = glideFrames(g, (y) => ({ opacity: y }));
    expect(frames[0]!.opacity).toBe(0);
    expect(frames.at(-1)!.opacity).toBe(500);
    expect(frames.length).toBeGreaterThan(30);
  });
});

describe("speed of the finger", () => {
  const drag = (marks: [number, number][]) => {
    const f = fingerSpeed();
    for (const [y, t] of marks) f.move(y, t);
    return f;
  };
  test("counts the last moments and not the whole way", () => {
    const f = drag([
      [0, 0],
      [100, 100],
      [102, 200],
      [104, 250],
      [106, 270],
    ]);
    expect(f.at(275)).toBeCloseTo(4 / 70, 2);
  });
  test("a finger that stopped before it was lifted has no speed", () => {
    const f = drag([
      [0, 0],
      [60, 30],
    ]);
    expect(f.at(40)).toBeGreaterThan(FLICK);
    expect(f.at(120)).toBe(0);
  });
  test("one mark, or marks of one moment, have no speed", () => {
    expect(fingerSpeed().at(0)).toBe(0);
    expect(drag([[5, 5]]).at(5)).toBe(0);
    expect(
      drag([
        [5, 5],
        [90, 5],
      ]).at(5),
    ).toBe(0);
  });
});

test("the end of the way resists more and more", () => {
  expect(stretch(-5)).toBe(0);
  expect(stretch(10)).toBeGreaterThan(3);
  expect(stretch(20) - stretch(10)).toBeLessThan(stretch(10));
  expect(stretch(5000)).toBeLessThan(32);
});
