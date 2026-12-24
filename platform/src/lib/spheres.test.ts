import { describe, expect, test } from "bun:test";
import {
  CLASSIC_SPHERES,
  SPHERE_COLORS,
  addOwnArea,
  firstRunAreas,
  lastSphereOrder,
  movedOrder,
  liveSpheres,
  nextSphereColor,
  sphereContextLine,
  sphereProjects,
} from "./spheres";

describe("areas of the first run", () => {
  test("eight areas in the order of the chips, each in its own color, none chosen", () => {
    expect(CLASSIC_SPHERES.map((a) => a.title)).toEqual([
      "Health",
      "Home",
      "Family & friends",
      "Partner",
      "Career",
      "Finance",
      "Creativity & rest",
      "Personal growth",
    ]);
    expect(new Set(CLASSIC_SPHERES.map((a) => a.color)).size).toBe(8);
    expect(CLASSIC_SPHERES.every((a) => SPHERE_COLORS.includes(a.color))).toBe(true);
    expect(firstRunAreas().some((a) => a.on)).toBe(false);
  });

  test("an own area joins as chosen with a free color; a name is not added twice", () => {
    const areas = addOwnArea(firstRunAreas(), "  Pets ");
    expect(areas.at(-1)).toMatchObject({ title: "Pets", on: true, color: "#F0605A" });
    expect(addOwnArea(areas, "pets")).toHaveLength(9);
    const home = addOwnArea(firstRunAreas(), "home");
    expect(home).toHaveLength(8);
    expect(home[1]?.on).toBe(true);
    expect(addOwnArea(areas, "  ")).toHaveLength(9);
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

describe("the order of spheres", () => {
  const list = [
    { id: "a", color: "#F08A3C", order: 1 },
    { id: "b", color: "#F08A3C", order: 1 },
    { id: "gone", color: "#F08A3C", order: 2, deletedAt: new Date() },
    { id: "c", color: "#F08A3C", order: null },
  ];
  const ids = (moved: { id: string; order: number }[]) =>
    liveSpheres(
      list.map((s) => ({ ...s, order: moved.find((m) => m.id === s.id)?.order ?? s.order })),
    ).map((s) => s.id);

  test("a sphere trades places with its live neighbor, with equal or missing order", () => {
    expect(liveSpheres(list).map((s) => s.id)).toEqual(["c", "a", "b"]);
    expect(ids(movedOrder(list, "a", 1))).toEqual(["c", "b", "a"]);
    expect(ids(movedOrder(list, "a", -1))).toEqual(["a", "c", "b"]);
  });

  test("the first cannot go up, the last cannot go down", () => {
    expect(movedOrder(list, "c", -1)).toEqual([]);
    expect(movedOrder(list, "b", 1)).toEqual([]);
    expect(movedOrder(list, "gone", 1)).toEqual([]);
  });

  test("a new sphere takes the last place", () => {
    expect(lastSphereOrder(list)).toBe(2);
    expect(lastSphereOrder([])).toBe(1);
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
