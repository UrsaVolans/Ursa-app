import { describe, expect, test } from "bun:test";
import {
  CLASSIC_SPHERES,
  SPHERE_COLORS,
  liveSpheres,
  nextSphereColor,
  sphereNeighbors,
  sphereProjects,
} from "./spheres";

describe("классический набор", () => {
  test("восемь сфер и десять цветов, как в прототипе", () => {
    expect(CLASSIC_SPHERES).toHaveLength(8);
    expect(SPHERE_COLORS).toHaveLength(10);
    expect(CLASSIC_SPHERES[0]?.title).toBe("Семья и друзья");
    expect(CLASSIC_SPHERES[7]?.icon).toBe("sprout");
  });
});

describe("liveSpheres и nextSphereColor", () => {
  test("скрывает удалённые и архивные, сортирует по order", () => {
    const list = liveSpheres([
      { id: "b", color: SPHERE_COLORS[1], order: 2 },
      { id: "a", color: SPHERE_COLORS[0], order: 1 },
      { id: "gone", color: SPHERE_COLORS[2], order: 3, deletedAt: new Date() },
      { id: "arch", color: SPHERE_COLORS[3], order: 4, archived: true },
    ]);
    expect(list.map((s) => s.id)).toEqual(["a", "b"]);
  });

  test("берёт первый свободный цвет", () => {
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

  test("соседи по порядку, удалённые и архивные пропускаются", () => {
    expect(sphereNeighbors(list, "b")).toMatchObject({ prev: { id: "a" }, next: { id: "c" } });
  });

  test("по краям соседа нет", () => {
    expect(sphereNeighbors(list, "a").prev).toBeNull();
    expect(sphereNeighbors(list, "c").next).toBeNull();
  });

  test("сферы нет среди живых — соседей нет", () => {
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

  test("проект в нескольких сферах — в каждой", () => {
    expect(sphereProjects(projects, "s1").map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(sphereProjects(projects, "s2").map((p) => p.id)).toEqual(["p2"]);
  });

  test("без сфер и без списка — пусто", () => {
    expect(sphereProjects(projects, "s3")).toEqual([]);
    expect(sphereProjects(undefined, "s1")).toEqual([]);
  });
});
