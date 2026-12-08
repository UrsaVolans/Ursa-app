import { describe, expect, test } from "bun:test";
import type { Row } from "~/data/collections";
import {
  milestoneCardLeft,
  milestoneProgress,
  nextMilestoneOrder,
  sortMilestones,
} from "./milestones";

function milestone(id: string, options: Partial<Row<"milestones">> = {}): Row<"milestones"> {
  return {
    id,
    projectId: "demo-project",
    title: id,
    order: 1,
    achieved: null,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    deletedAt: null,
    ...options,
  };
}

describe("вехи проекта", () => {
  test("сортировка по order, потом createdAt; удалённые и чужие проекты скрыты", () => {
    const rows = [
      milestone("third", { order: 3 }),
      milestone("second-later", { order: 2, createdAt: new Date("2026-12-03T10:00:00Z") }),
      milestone("second-earlier", { order: 2, createdAt: new Date("2026-12-02T10:00:00Z") }),
      milestone("deleted", { order: 0, deletedAt: new Date("2026-12-04T10:00:00Z") }),
      milestone("other-project", { projectId: "another-project" }),
    ];

    expect(sortMilestones(rows, "demo-project").map((row) => row.id)).toEqual([
      "second-earlier",
      "second-later",
      "third",
    ]);
  });

  test("новая веха получает максимальный order плюс один", () => {
    const rows = [
      milestone("first", { order: 1 }),
      milestone("last", { order: 5 }),
      milestone("deleted", { order: 90, deletedAt: new Date() }),
    ];

    expect(nextMilestoneOrder(rows, "demo-project")).toBe(6);
    expect(nextMilestoneOrder([], "demo-project")).toBe(1);
  });

  test("счётчик — достигнутые из общего количества", () => {
    expect(
      milestoneProgress([
        milestone("one", { achieved: "2026-12-08" }),
        milestone("two"),
        milestone("three", { achieved: "2026-12-09" }),
      ]),
    ).toEqual({ achieved: 2, total: 3 });
  });

  test("карточка центрируется, но не выходит за края полосы", () => {
    expect(milestoneCardLeft(5, 240, 350)).toBe(0);
    expect(milestoneCardLeft(175, 240, 350)).toBe(55);
    expect(milestoneCardLeft(345, 240, 350)).toBe(110);
    expect(milestoneCardLeft(40, 240, 180)).toBe(0);
  });
});
