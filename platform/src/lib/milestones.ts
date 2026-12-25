import type { Row } from "~/data/collections";
import type { Day } from "~/lib/dates";

export type Milestone = Row<"milestones">;

/** Project milestones: ordered by order, then createdAt on ties. */
export function sortMilestones(rows: Milestone[], projectId: string): Milestone[] {
  return rows
    .filter((milestone) => !milestone.deletedAt && milestone.projectId === projectId)
    .sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.getTime() - b.createdAt.getTime(),
    );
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
export function stageCaption(
  path: readonly PathStage[],
  tappedId?: string | null,
): { name: string; rest: string } {
  const tapped = path.findIndex((s) => s.id === tappedId);
  const index = tapped >= 0 ? tapped : path.findIndex((s) => s.state === "current");
  const stage = path[index];
  return stage
    ? { name: stage.title, rest: `${index + 1} of ${path.length}` }
    : { name: "No current stage", rest: "" };
}

/** One stage as the form holds it until "Save". */
export type StageDraft = {
  title: string;
  achieved: Day | null;
  current: boolean;
  /** Place in the list, from 0 */
  index: number;
};

/**
 * What saving one stage writes: the stage, the new places of the others, and the current stage of the
 * project when it changes (undefined otherwise). A finished stage is never left as the current one.
 */
export function stageSave(
  rows: Milestone[],
  project: { id: string; currentStageId?: string | null },
  id: string,
  draft: StageDraft,
): {
  stage: { id: string; title: string; achieved: Day | null; order: number };
  others: { id: string; order: number }[];
  currentStageId?: string | null;
} {
  const others = sortMilestones(rows, project.id).filter((m) => m.id !== id);
  const index = Math.max(0, Math.min(draft.index, others.length));
  const orderOf = (at: number) => (at < index ? at + 1 : at + 2);
  const stored = project.currentStageId ?? null;
  const next = draft.current && !draft.achieved ? id : stored === id ? null : stored;
  return {
    stage: { id, title: draft.title.trim(), achieved: draft.achieved, order: index + 1 },
    others: others.flatMap((m, at) =>
      m.order === orderOf(at) ? [] : [{ id: m.id, order: orderOf(at) }],
    ),
    ...(next === stored ? {} : { currentStageId: next }),
  };
}
