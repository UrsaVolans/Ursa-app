// History of a project by day (#658): notes, finished stages and work, newest day first.
import { taskDoneDays } from "./balance";
import { type Day, dayOf } from "./dates";
import { fmtHours } from "./format";
import { sortProjectNotes, type ProjectNote } from "./project-notes";

type HistoryTask = {
  id: string;
  title: string;
  projectId: string | null;
  status: string;
  date: Day | null;
  doneAt?: Date | null;
  repeat?: unknown;
  repeatDone?: readonly Day[] | null;
  deletedAt?: Date | null;
};
type HistoryStage = {
  id: string;
  projectId: string;
  title: string;
  order?: number | null;
  achieved: Day | null;
  deletedAt?: Date | null;
};

/** One task in the open line of work: finished that day, or only worked on. */
export type HistoryWorkTask = { id: string; title: string; minutes: number; done: boolean };
export type HistoryDay = {
  day: Day;
  notes: ProjectNote[];
  stages: { id: string; title: string }[];
  /** Finished tasks first. Empty when nothing was finished or logged that day. */
  tasks: HistoryWorkTask[];
};

/**
 * Days on which a task was finished. As everywhere, a task counts on its own day; one finished
 * ahead of its date counts on the day it was finished, so the history has no days to come.
 */
export function taskFinishedDays(task: HistoryTask): Day[] {
  const days = taskDoneDays(task);
  if (task.repeat || !task.doneAt) return days;
  const finished = dayOf(task.doneAt);
  return days.map((day) => (day > finished ? finished : day));
}

export function projectHistory(input: {
  projectId: string;
  notes: readonly ProjectNote[];
  stages: readonly HistoryStage[];
  tasks: readonly HistoryTask[];
  times: readonly { taskId: string; day: Day; minutes: number }[];
}): HistoryDay[] {
  const { projectId } = input;
  const days = new Map<Day, HistoryDay>();
  const at = (day: Day): HistoryDay => {
    const found = days.get(day) ?? { day, notes: [], stages: [], tasks: [] };
    days.set(day, found);
    return found;
  };

  for (const note of sortProjectNotes([...input.notes], projectId)) at(note.date).notes.push(note);

  const stages = input.stages
    .filter((s) => !s.deletedAt && s.projectId === projectId && s.achieved)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  for (const s of stages) at(s.achieved!).stages.push({ id: s.id, title: s.title });

  const tasks = new Map(
    input.tasks.filter((t) => !t.deletedAt && t.projectId === projectId).map((t) => [t.id, t]),
  );
  const work = (task: HistoryTask, day: Day): HistoryWorkTask => {
    const list = at(day).tasks;
    let row = list.find((r) => r.id === task.id);
    if (!row) list.push((row = { id: task.id, title: task.title, minutes: 0, done: false }));
    return row;
  };
  for (const task of tasks.values())
    for (const day of taskFinishedDays(task)) work(task, day).done = true;
  for (const { taskId, day, minutes } of input.times) {
    const task = tasks.get(taskId);
    if (task && minutes > 0) work(task, day).minutes += minutes;
  }

  for (const day of days.values()) day.tasks.sort((a, b) => Number(b.done) - Number(a.done));
  return [...days.values()].sort((a, b) => b.day.localeCompare(a.day));
}

/** `Notes only`: the days with a note, without stages and work. */
export const historyNotesOnly = (days: readonly HistoryDay[]): HistoryDay[] =>
  days.filter((d) => d.notes.length).map((d) => ({ ...d, stages: [], tasks: [] }));

/** Line of work: "2 done · 15 min logged", "35 min logged", "2 done". Empty without work. */
export function historyWorkLine(tasks: readonly HistoryWorkTask[]): string {
  const done = tasks.filter((t) => t.done).length;
  const minutes = tasks.reduce((sum, t) => sum + t.minutes, 0);
  return [done ? `${done} done` : "", minutes ? `${fmtHours(minutes)} logged` : ""]
    .filter(Boolean)
    .join(" · ");
}

/** The pinned note of a project; a deleted note leaves the project without one. */
export function pinnedNote(
  project: { id: string; pinnedNoteId?: string | null },
  notes: readonly ProjectNote[],
): ProjectNote | null {
  if (!project.pinnedNoteId) return null;
  return (
    notes.find(
      (n) => n.id === project.pinnedNoteId && n.projectId === project.id && !n.deletedAt,
    ) ?? null
  );
}
