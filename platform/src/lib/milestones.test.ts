import { describe, expect, test } from "bun:test";
import type { Row } from "~/data/collections";
import { sortMilestones, stageCaption, stagePath, stageSave } from "./milestones";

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
    expect(stageCaption(path)).toEqual({ name: "Body", rest: "2 of 2" });
    expect(stageCaption(path, "Yarn")).toEqual({ name: "Yarn", rest: "1 of 2" });
    expect(stageCaption(stagePath({ id: "demo-project" }, rows)).name).toBe("No current stage");
  });
});

describe("saving one stage", () => {
  const rows = [
    milestone("Yarn", { order: 1 }),
    milestone("Body", { order: 2 }),
    milestone("Sleeves", { order: 3 }),
  ];
  const project = { id: "demo-project", currentStageId: "Body" };
  const draft = { title: " Body ", achieved: null, current: true, index: 1 };

  test("finishing the current stage leaves none current", () => {
    const write = stageSave(rows, project, "Body", {
      ...draft,
      achieved: "2026-12-05",
      current: false,
    });
    expect(write.currentStageId).toBeNull();
    expect(write.stage).toEqual({ id: "Body", title: "Body", achieved: "2026-12-05", order: 2 });
    expect(write.others).toEqual([]);
  });

  test("a finished stage is never stored as current", () => {
    const write = stageSave(rows, project, "Sleeves", {
      title: "Sleeves",
      achieved: "2026-12-05",
      current: true,
      index: 2,
    });
    expect(write.currentStageId).toBeUndefined();
  });

  test("a stage made current takes over, and a finished one opens again", () => {
    const finished = rows.map((m) => (m.id === "Yarn" ? { ...m, achieved: "2026-12-01" } : m));
    const write = stageSave(finished, project, "Yarn", {
      title: "Yarn",
      achieved: null,
      current: true,
      index: 0,
    });
    expect(write.stage.achieved).toBeNull();
    expect(write.currentStageId).toBe("Yarn");
  });

  test("the arrows move the stage by places; a new one can stand anywhere", () => {
    expect(stageSave(rows, project, "Body", { ...draft, index: 0 }).others).toEqual([
      { id: "Yarn", order: 2 },
    ]);
    const added = stageSave(rows, project, "new", { ...draft, current: false, index: 3 });
    expect(added.stage.order).toBe(4);
    expect(added.others).toEqual([]);
  });
});
