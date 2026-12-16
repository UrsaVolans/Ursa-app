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
