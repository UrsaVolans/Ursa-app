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
