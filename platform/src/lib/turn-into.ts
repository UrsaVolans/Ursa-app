// Turning a task, a habit, a day note or an idea into another of them (#694, #625): what the new entry starts
// with and what stays of the old one. The past does not change; the new entry starts today.
// Written in one transaction by server/turn-into.ts.
import type { Draft, Row } from "~/data/collections";
import { addDays, type Day } from "./dates";
import { habitArchiveFields, type HabitRecord } from "./habits";
import type { GrownKind } from "./ideas";
import { splitQuickText } from "./quick-add";
import { editFromDay, type RepeatRule } from "./repeat";
import { seriesEndDraft } from "./task-save";
import type { PartKey } from "./today-board";

export type EntryKind = "task" | "habit" | "note" | "idea";

export const KIND_NAMES: Record<EntryKind, string> = {
  task: "Task",
  habit: "Habit",
  note: "Note",
  idea: "Idea",
};

/** "a task", "an idea": the kind inside a sentence. */
export const kindInText = (kind: EntryKind): string => `${kind === "idea" ? "an" : "a"} ${kind}`;

/** Collection in which each kind is stored. */
export const KIND_COLL = {
  task: "tasks",
  habit: "habits",
  note: "dayLogs",
  idea: "ideas",
} as const;
export type EntryColl = (typeof KIND_COLL)[EntryKind];

export const kindOf = (coll: EntryColl): EntryKind =>
  (Object.keys(KIND_COLL) as EntryKind[]).find((kind) => KIND_COLL[kind] === coll)!;

/** Longest name of a habit. */
export const HABIT_TITLE_MAX = 80;

/** What passes from one form to the next. A form keeps here also what it cannot show itself. */
export type EntrySeed = {
  title: string;
  note: string;
  part: PartKey;
  spheres: string[];
  projectId: string | null;
  /** Days of a habit, 0 = Monday; null: every day */
  weekdays: number[] | null;
};

export const EMPTY_SEED: EntrySeed = {
  title: "",
  note: "",
  part: "any",
  spheres: [],
  projectId: null,
  weekdays: null,
};

/** Text of a note: the title, then the rest on the lines below it. */
export const seedText = (seed: Pick<EntrySeed, "title" | "note">): string =>
  [seed.title.trim(), seed.note.trim()].filter(Boolean).join("\n");

/** The first line of a note is the title. */
export const textSeed = (text: string): Pick<EntrySeed, "title" | "note"> => splitQuickText(text);

/** A habit has a name only: is there text that it cannot keep? */
export const habitLosesText = (seed: Pick<EntrySeed, "title" | "note">): boolean =>
  !!seed.note.trim() || seed.title.trim().length > HABIT_TITLE_MAX;

/** Days of the habit out of a repeat rule; null when a habit cannot repeat like that. */
export function ruleWeekdays(rule: RepeatRule | null, dayIndex: number): number[] | null {
  if (rule?.unit !== "week" || rule.every !== 1) return null;
  return rule.weekdays?.length ? [...rule.weekdays].sort((a, b) => a - b) : [dayIndex];
}

/** What becomes of the old record: nothing, removal, or these fields. */
export type Leaving<T> = "keep" | "remove" | T;

/**
 * A completed task stays as it is, an empty one goes. With time on it an open task is cancelled:
 * it leaves the lists, its minutes stay in the totals. A series ends before today, or after it
 * when today already has a mark or time.
 */
export function taskLeaving(
  base: Draft<"tasks">,
  task: Row<"tasks">,
  { today, spentDays, at }: { today: Day; spentDays: readonly Day[]; at: Date },
): Leaving<Partial<Draft<"tasks">>> {
  if (task.repeat && task.date) {
    const series = { ...task, repeat: task.repeat, date: task.date };
    const from = editFromDay(series, today, spentDays.includes(today));
    const ended = seriesEndDraft(base, series, from, at);
    if (ended) return ended;
  } else if (task.status !== "open") return "keep";
  return spentDays.length ? { status: "cancelled" } : "remove";
}

/** The idea stays under "Grown" and names what it became. */
export function ideaLeaving(
  madeColl: EntryColl,
  madeId: string,
): Leaving<{ grownKind: GrownKind; grownId: string }> {
  const kind = kindOf(madeColl);
  return kind === "idea" ? "remove" : { grownKind: kind, grownId: madeId };
}

/** The habit goes to the archive with its marks; today stays its day only when it has a mark. */
export function habitLeaving(
  habit: HabitRecord,
  { today, markedToday }: { today: Day; markedToday: boolean },
): { archived: boolean; endDate: Day | null } {
  if (habit.archived) return habitArchiveFields(habit, true, habit.startDate, today);
  return { archived: true, endDate: markedToday ? today : addDays(today, -1) };
}
