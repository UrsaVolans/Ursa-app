import { describe, expect, test } from "bun:test";
import type { Row } from "~/data/collections";
import {
  milestoneCardLeft,
  milestoneProgress,
  nextMilestoneOrder,
  sortMilestones,
  stageCaption,
  stagePath,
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

describe("project milestones", () => {
  test("sorted by order then createdAt; deleted and other-project rows hidden", () => {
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

  test("new milestone gets max order plus one", () => {
    const rows = [
      milestone("first", { order: 1 }),
      milestone("last", { order: 5 }),
      milestone("deleted", { order: 90, deletedAt: new Date() }),
    ];

    expect(nextMilestoneOrder(rows, "demo-project")).toBe(6);
    expect(nextMilestoneOrder([], "demo-project")).toBe(1);
  });

  test("counter reports achieved out of total", () => {
    expect(
      milestoneProgress([
        milestone("one", { achieved: "2026-12-08" }),
        milestone("two"),
        milestone("three", { achieved: "2026-12-09" }),
      ]),
    ).toEqual({ achieved: 2, total: 3 });
  });

  test("card centers over tick without overflowing bar edges", () => {
    expect(milestoneCardLeft(5, 240, 350)).toBe(0);
    expect(milestoneCardLeft(175, 240, 350)).toBe(55);
    expect(milestoneCardLeft(345, 240, 350)).toBe(110);
    expect(milestoneCardLeft(40, 240, 180)).toBe(0);
  });

  test("path: reached, current and ahead; a finished stage is never current", () => {
    const rows = [
      milestone("Yarn", { order: 1, achieved: "2026-12-02" }),
      milestone("Body", { order: 2 }),
      milestone("Sleeves", { order: 3 }),
    ];
    const states = (currentStageId: string | null) =>
      stagePath({ id: "demo-project", currentStageId }, rows).map((s) => s.state);
    expect(states("Body")).toEqual(["reached", "current", "ahead"]);
    expect(states("Yarn")).toEqual(["reached", "ahead", "ahead"]);
    expect(states(null)).toEqual(["reached", "ahead", "ahead"]);
  });

  test("caption: the tapped stage, else the current one, else none", () => {
    const rows = [milestone("Yarn", { order: 1 }), milestone("Body", { order: 2 })];
    const path = stagePath({ id: "demo-project", currentStageId: "Body" }, rows);
    expect(stageCaption(path)).toBe("Body · 2 of 2");
    expect(stageCaption(path, "Yarn")).toBe("Yarn · 1 of 2");
    expect(stageCaption(stagePath({ id: "demo-project" }, rows))).toBe("No current stage");
  });
});
