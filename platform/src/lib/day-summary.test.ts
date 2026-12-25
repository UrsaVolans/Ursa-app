import { describe, expect, test } from "bun:test";
import { dialArcs, dialLegend, edgeSpeed } from "./day-summary";

describe("edgeSpeed: edge auto-scroll", () => {
  test("idle in the middle", () => {
    expect(edgeSpeed(300, 100, 700, 60, 900)).toBe(0);
  });
  test("negative near top, positive near bottom, faster closer to the edge", () => {
    expect(edgeSpeed(130, 100, 700, 60, 900)).toBe(-450);
    expect(edgeSpeed(90, 100, 700, 60, 900)).toBe(-900);
    expect(edgeSpeed(670, 100, 700, 60, 900)).toBe(450);
    expect(edgeSpeed(800, 100, 700, 60, 900)).toBe(900);
  });
  test("disabled when container is shorter than two edge zones", () => {
    expect(edgeSpeed(110, 100, 200, 60, 900)).toBe(0);
  });
});

describe("dialArcs (#538)", () => {
  const p = (id: string, minutes: number) => ({ id, label: id, minutes, color: "red" });

  test("empty and zero-minute parts give no arcs", () => {
    expect(dialArcs([])).toEqual([]);
    expect(dialArcs([p("a", 0)])).toEqual([]);
  });

  test("arcs follow each other from the top, largest first, with a gap after each", () => {
    const arcs = dialArcs([p("small", 25), p("big", 50)]);
    expect(arcs.map((a) => a.id)).toEqual(["big", "small"]);
    expect(arcs[0]!.from).toBe(0);
    expect(arcs[0]!.to).toBeCloseTo(240 - 2.8);
    expect(arcs[1]!.from).toBeCloseTo(240);
    expect(arcs[1]!.to).toBeCloseTo(360 - 2.8);
  });

  test("the gap is wider from four spheres on", () => {
    const arcs = dialArcs([p("a", 90), p("b", 90), p("c", 90), p("d", 90)]);
    expect(arcs[0]!.to).toBeCloseTo(90 - 3.6);
  });

  test("a few minutes stay visible", () => {
    const arc = dialArcs([p("a", 600), p("b", 1)])[1]!;
    expect(arc.to - arc.from).toBeCloseTo(2.5);
  });
});

describe("dialLegend (#538)", () => {
  const p = (id: string, minutes: number) => ({ id, label: id, minutes, color: "red" });

  test("up to three spheres are all listed, largest first", () => {
    const { rows, rest } = dialLegend([p("a", 10), p("b", 30), p("c", 20)]);
    expect(rows.map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(rest).toBeNull();
  });

  test("from four up the two largest are listed and the rest fold together", () => {
    const { rows, rest } = dialLegend([p("a", 10), p("b", 30), p("c", 20), p("d", 5), p("e", 0)]);
    expect(rows.map((r) => r.id)).toEqual(["b", "c"]);
    expect(rest).toEqual({ count: 2, minutes: 15, parts: [p("a", 10), p("d", 5)] });
  });
});
