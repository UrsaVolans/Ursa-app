import type { Row } from "~/data/collections";

export type Milestone = Row<"milestones">;

/** Вехи проекта: сначала порядок, при равном порядке — время создания. */
export function sortMilestones(rows: Milestone[], projectId: string): Milestone[] {
  return rows
    .filter((milestone) => !milestone.deletedAt && milestone.projectId === projectId)
    .sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.getTime() - b.createdAt.getTime(),
    );
}

/** Новая веха встаёт после наибольшего активного order. */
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

/** Карточка остаётся в пределах полосы, даже у первого и последнего делений. */
export function milestoneCardLeft(center: number, cardWidth: number, barWidth: number): number {
  return Math.max(0, Math.min(center - cardWidth / 2, Math.max(0, barWidth - cardWidth)));
}
