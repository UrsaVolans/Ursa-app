import { describe, expect, test } from "bun:test";
import { CLASSIC_SPHERES, SPHERE_COLORS, liveSpheres, nextSphereColor } from "./spheres";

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
