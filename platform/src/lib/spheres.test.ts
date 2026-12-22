import { describe, expect, test } from "bun:test";
import {
  CLASSIC_SPHERES,
  SPHERE_COLORS,
  liveSpheres,
  nextSphereColor,
  sphereContextLine,
  sphereNeighbors,
  sphereProjects,
} from "./spheres";

describe("classic life spheres preset", () => {
  test("eight spheres and ten colors matching prototype", () => {
    expect(CLASSIC_SPHERES).toHaveLength(8);
    expect(SPHERE_COLORS).toHaveLength(10);
    expect(CLASSIC_SPHERES[0]?.title).toBe("Family & friends");
    expect(CLASSIC_SPHERES[7]?.icon).toBe("sprout");
  });
});

describe("liveSpheres and nextSphereColor", () => {
  test("hides deleted and archived spheres and sorts by order", () => {
    const list = liveSpheres([
      { id: "b", color: SPHERE_COLORS[1], order: 2 },
      { id: "a", color: SPHERE_COLORS[0], order: 1 },
      { id: "gone", color: SPHERE_COLORS[2], order: 3, deletedAt: new Date() },
      { id: "arch", color: SPHERE_COLORS[3], order: 4, archived: true },
    ]);
    expect(list.map((s) => s.id)).toEqual(["a", "b"]);
  });

  test("picks first unused color", () => {
    expect(nextSphereColor([])).toBe(SPHERE_COLORS[0]);
    expect(
      nextSphereColor([
        { id: "1", color: SPHERE_COLORS[0], order: 1 },
        { id: "2", color: SPHERE_COLORS[2], order: 2 },
      ]),
    ).toBe(SPHERE_COLORS[1]);
  });
});

describe("sphereNeighbors (#5)", () => {
  const list = [
    { id: "b", color: "#000000", order: 2 },
    { id: "a", color: "#000000", order: 1 },
    { id: "gone", color: "#000000", order: 1.5, deletedAt: new Date() },
    { id: "old", color: "#000000", order: 2.5, archived: true },
    { id: "c", color: "#000000", order: 3 },
  ];

  test("adjacent neighbors in order, skipping deleted and archived", () => {
    expect(sphereNeighbors(list, "b")).toMatchObject({ prev: { id: "a" }, next: { id: "c" } });
  });

  test("no wrap-around at edges", () => {
    expect(sphereNeighbors(list, "a").prev).toBeNull();
    expect(sphereNeighbors(list, "c").next).toBeNull();
  });

  test("missing sphere has no neighbors", () => {
    expect(sphereNeighbors(list, "old")).toEqual({ prev: null, next: null });
    expect(sphereNeighbors(undefined, "a")).toEqual({ prev: null, next: null });
  });
});

describe("sphereProjects (#5)", () => {
  const projects = [
    { id: "p1", sphereIds: ["s1"] },
    { id: "p2", sphereIds: ["s1", "s2"] },
    { id: "p3", sphereIds: [] },
    { id: "p4" },
  ];

  test("project in multiple spheres appears in each", () => {
    expect(sphereProjects(projects, "s1").map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(sphereProjects(projects, "s2").map((p) => p.id)).toEqual(["p2"]);
  });

  test("no spheres and empty project list return empty", () => {
    expect(sphereProjects(projects, "s3")).toEqual([]);
    expect(sphereProjects(undefined, "s1")).toEqual([]);
  });
});

describe("sphereContextLine (#546)", () => {
  const projects = [
    { id: "p3", title: "Third", status: "active", order: 3, sphereIds: ["s1"] },
    { id: "p1", title: "First", status: "active", order: 1, sphereIds: ["s1"] },
    { id: "p2", title: "Second", status: "active", order: 2, sphereIds: ["s1"] },
    { id: "pf", title: "Frozen", status: "frozen", order: 0, sphereIds: ["s1"] },
    {
      id: "pd",
      title: "Deleted",
      status: "active",
      order: 0,
      deletedAt: new Date(),
      sphereIds: ["s1"],
    },
  ];

  test("prefers trimmed includes over active projects", () => {
    expect(sphereContextLine({ id: "s1", includes: "  body, sleep, movement  " }, projects)).toBe(
      "body, sleep, movement",
    );
  });

  test("falls back to up to two active projects in order when includes is empty", () => {
    expect(sphereContextLine({ id: "s1", includes: "   " }, projects)).toBe("First · Second");
  });

  test("returns empty string when neither includes nor active projects exist", () => {
    expect(sphereContextLine({ id: "s2", includes: "" }, projects)).toBe("");
  });
});
