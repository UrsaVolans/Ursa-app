// Quick add (#494): records built from the one-field sheet behind the round button next to the bottom bar.
// A task goes to the Inbox (no date, project or sphere); a note goes to today's day notes.
import type { Draft } from "~/data/collections";
import type { Day } from "./dates";
import { taskDraft } from "./task-save";

export type QuickKind = "task" | "note";

/** Longest title a task record accepts; longer text keeps the rest in the task note. */
export const QUICK_TITLE_MAX = 200;

/** Splits entered text into a task title (first line) and a note (remaining lines or overflow). */
export function splitQuickText(text: string): { title: string; note: string } {
  const trimmed = text.trim();
  const nl = trimmed.indexOf("\n");
  let title = nl === -1 ? trimmed : trimmed.slice(0, nl).trim();
  let note = nl === -1 ? "" : trimmed.slice(nl + 1).trim();
  if (title.length > QUICK_TITLE_MAX) {
    note = [title.slice(QUICK_TITLE_MAX).trim(), note].filter(Boolean).join("\n");
    title = title.slice(0, QUICK_TITLE_MAX).trim();
  }
  return { title, note };
}

/** New open Inbox task: dateless, outside any project, "any time" part. */
export function quickTaskDraft({
  text,
  id,
  tasks,
  day,
}: {
  text: string;
  id: string;
  tasks: Parameters<typeof taskDraft>[0]["tasks"];
  /** Today, used only as the anchor taskDraft expects. */
  day: Day;
}): Draft<"tasks"> {
  const { title, note } = splitQuickText(text);
  return taskDraft({
    editing: null,
    form: { title, note, part: "any", date: null, projectId: null, repeat: null },
    id,
    tasks,
    day,
    startNow: false,
  });
}

/** Non-empty trimmed lines in Quick add input (study 141: 2+ reveals "One task per line"). */
export function quickTaskLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Builds one Inbox task (first line = title, rest = note) or, when `splitLines` is enabled with
 * 2+ non-empty lines, one Inbox task per line with sequential order values (study 141).
 */
export function quickTaskDrafts({
  text,
  splitLines,
  makeId,
  tasks,
  day,
}: {
  text: string;
  splitLines: boolean;
  makeId: () => string;
  tasks: Parameters<typeof taskDraft>[0]["tasks"];
  day: Day;
}): Draft<"tasks">[] {
  const lines = quickTaskLines(text);
  if (!splitLines || lines.length < 2) {
    return [quickTaskDraft({ text, id: makeId(), tasks, day })];
  }
  const acc = [...tasks];
  const drafts: Draft<"tasks">[] = [];
  for (const line of lines) {
    const draft = quickTaskDraft({ text: line, id: makeId(), tasks: acc, day });
    drafts.push(draft);
    acc.push({
      id: draft.id,
      date: draft.date ?? null,
      dayPart: draft.dayPart ?? "any",
      order: draft.order ?? null,
      deletedAt: null,
    });
  }
  return drafts;
}

/** New day note for `day` at `time` ("HH:MM"). */
export function quickNoteDraft({
  text,
  id,
  day,
  time,
}: {
  text: string;
  id: string;
  day: Day;
  time: string;
}): Draft<"dayLogs"> {
  return { id, day, time, text: text.trim() };
}
