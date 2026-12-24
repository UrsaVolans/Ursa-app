import type { Row } from "~/data/collections";

export type Milestone = Row<"milestones">;

/** Project milestones: ordered by order, then createdAt on ties. */
export function sortMilestones(rows: Milestone[], projectId: string): Milestone[] {
  return rows
    .filter((milestone) => !milestone.deletedAt && milestone.projectId === projectId)
    .sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.getTime() - b.createdAt.getTime(),
    );
}

/** New milestone is placed after the highest active order. */
export function nextMilestoneOrder(rows: Milestone[], projectId: string): number {
  return (
    1 +
    Math.max(
      0,
      ...rows
        .filter((milestone) => !milestone.deletedAt && milestone.projectId === projectId)
        .map((milestone) => milestone.order ?? 0),
    )
  );
}

export function milestoneProgress(rows: Milestone[]): { achieved: number; total: number } {
  return {
    achieved: rows.filter((milestone) => !!milestone.achieved).length,
    total: rows.length,
  };
}

/** Card stays clamped inside bar bounds even at first and last ticks. */
export function milestoneCardLeft(center: number, cardWidth: number, barWidth: number): number {
  return Math.max(0, Math.min(center - cardWidth / 2, Math.max(0, barWidth - cardWidth)));
}

export type StageState = "reached" | "current" | "ahead";
export type PathStage = { id: string; title: string; achieved: string | null; state: StageState };

/** Most stages whose names still stand under their marks; with more only the marks stay. */
export const PATH_NAMES_MAX = 5;

/** Path of the stages (#658). A finished stage is reached even if it is still chosen as current. */
export function stagePath(
  project: { id: string; currentStageId?: string | null },
  rows: Milestone[],
): PathStage[] {
  return sortMilestones(rows, project.id).map((m) => ({
    id: m.id,
    title: m.title,
    achieved: m.achieved,
    state: m.achieved ? "reached" : m.id === project.currentStageId ? "current" : "ahead",
  }));
}

/** Caption under a path of marks only: "Sleeves · 3 of 8" for the tapped or the current stage. */
export function stageCaption(path: readonly PathStage[], tappedId?: string | null): string {
  const tapped = path.findIndex((s) => s.id === tappedId);
  const index = tapped >= 0 ? tapped : path.findIndex((s) => s.state === "current");
  const stage = path[index];
  return stage ? `${stage.title} · ${index + 1} of ${path.length}` : "No current stage";
}
