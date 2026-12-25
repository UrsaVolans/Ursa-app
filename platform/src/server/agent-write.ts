// Mutations allowed for agents (#43): add task, mark done, reschedule to another day/part,
// move to another project/sphere, mark habit. Since #272: archive and restore tasks.
// Permanent deletion is forbidden for agents.
// Uses the same persistence helpers as UI screens so agent edits match screen edits.
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { type CollName, collections, type Draft, type Row } from "~/data/collections";
import { appDb } from "~/db/client";
import { habitMarks, habits, projects, spheres, tasks } from "~/db/schema";
import { type Day, today } from "~/lib/dates";
import { habitMarkId, habitPlanOn, markPatch } from "~/lib/habits";
import { newId } from "~/lib/id";
import { repeatShownOn, seriesOver, toggleDay } from "~/lib/repeat";
import { nextOrderInPart } from "~/lib/task-sheet";
import { partOfTime } from "~/lib/task-time";
import type { PartKey } from "~/lib/today-board";
import { listRecords, removeRecord, saveRecord } from "~/server/records";
import { replaceTaskSpheres } from "~/server/task-spheres";

/** Refusal error whose message can be surfaced directly to the agent. */
export class Refusal extends Error {}

async function save<C extends CollName>(coll: C, draft: Draft<C>, known: Date | null) {
  const checked = collections[coll].record.parse(draft) as { id: string };
  const result = await saveRecord(coll, checked, known);
  if (!result.ok) throw new Refusal("This record was just changed. Read again and retry.");
}

async function liveTask(id: string): Promise<Row<"tasks">> {
  const [row] = await appDb()
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)));
  if (!row) throw new Refusal("No task with that id.");
  return row;
}

async function checkProject(id: string | null | undefined) {
  if (!id) return;
  const [row] = await appDb()
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)));
  if (!row) throw new Refusal("No project with that id. Use list_projects.");
}

async function checkSpheres(ids: readonly string[] | undefined) {
  if (!ids?.length) return;
  const found = await appDb()
    .select({ id: spheres.id })
    .from(spheres)
    .where(and(inArray(spheres.id, [...ids]), isNull(spheres.deletedAt)));
  if (found.length !== new Set(ids).size) {
    throw new Refusal("No sphere with that id. Use list_spheres.");
  }
}

/** Record stripped of server-managed timestamps. */
function draftOf(row: Row<"tasks">): Draft<"tasks"> {
  const { createdAt: _c, updatedAt: _u, deletedAt: _d, ...draft } = row;
  return draft;
}

/**
 * Part and time of a task as in the task sheet (#665): the time chooses the part, a part named
 * without a time clears it. A contradiction is refused, so that no time is lost silently.
 */
function placeInDay(
  date: Day | null,
  { part, time }: { part?: PartKey; time?: string | null },
  was: { dayPart: PartKey; time: string | null } = { dayPart: "any", time: null },
): { dayPart: PartKey; time: string | null } {
  if (time) {
    if (!date) throw new Refusal("A time needs a date: pass date as well.");
    const own = partOfTime(time);
    if (part && part !== own) {
      throw new Refusal(`${time} is in the part "${own}": pass that part or only the time.`);
    }
    return { dayPart: own, time };
  }
  const keeps = date && time === undefined && part === undefined;
  return { dayPart: part ?? was.dayPart, time: keeps ? was.time : null };
}

export type NewTask = {
  title: string;
  note?: string;
  date?: Day | null;
  part?: PartKey;
  /** HH:MM */
  time?: string;
  projectId?: string | null;
  sphereIds?: string[];
};

export async function addTask(input: NewTask): Promise<string> {
  await checkProject(input.projectId);
  await checkSpheres(input.sphereIds);
  const id = newId();
  const date = input.date ?? null;
  const { dayPart, time } = placeInDay(date, input);
  await save(
    "tasks",
    {
      id,
      title: input.title,
      note: input.note ?? "",
      projectId: input.projectId ?? null,
      date,
      dayPart,
      time,
      order: nextOrderInPart(await listRecords("tasks"), date, dayPart, id),
      status: "open",
      firstPlannedDate: date,
      carriedCount: 0,
    },
    null,
  );
  if (input.sphereIds?.length) await replaceTaskSpheres(id, input.sphereIds);
  return id;
}

export async function setTaskDone(id: string, done: boolean, now = new Date()) {
  const row = await liveTask(id);
  if (row.repeat) return setRepeatDoneToday(row, done, now);
  if ((row.status === "done") === done) return;
  await save(
    "tasks",
    { ...draftOf(row), status: done ? "done" : "open", doneAt: done ? now : null },
    row.updatedAt,
  );
}

/** Repeating task (#84): toggles today's occurrence only, matching circle tap in app. */
async function setRepeatDoneToday(row: Row<"tasks">, done: boolean, now: Date) {
  const day = today(now);
  if (!repeatShownOn(row, day)) throw new Refusal("This repeating task has no occurrence today.");
  if (row.repeatDone.includes(day) === done) return;
  const repeatDone = toggleDay(row.repeatDone, day);
  const over = seriesOver({ ...row, repeatDone }, day);
  await save(
    "tasks",
    { ...draftOf(row), repeatDone, status: over ? "done" : "open", doneAt: over ? now : null },
    row.updatedAt,
  );
}

export type TaskMove = {
  date?: Day | null;
  part?: PartKey;
  /** HH:MM; null clears it */
  time?: string | null;
  projectId?: string | null;
  sphereIds?: string[];
};

/** Reschedule or move: change date/dayPart/time, projectId, or sphereIds. */
export async function moveTask(id: string, move: TaskMove) {
  const row = await liveTask(id);
  if (row.repeat) {
    throw new Refusal(
      "This repeating task: moving one occurrence or editing the repeat is only available in the app.",
    );
  }
  await checkProject(move.projectId);
  await checkSpheres(move.sphereIds);

  const date = move.date === undefined ? row.date : move.date;
  const { dayPart, time } = placeInDay(date, move, row);
  const newDay = date !== row.date;
  const newPlace = newDay || dayPart !== row.dayPart;
  await save(
    "tasks",
    {
      ...draftOf(row),
      date,
      dayPart,
      time,
      projectId: move.projectId === undefined ? row.projectId : move.projectId,
      order: newPlace ? nextOrderInPart(await listRecords("tasks"), date, dayPart, id) : row.order,
      // Manual reschedule resets autoshift counter — matching task sheet behavior.
      firstPlannedDate: newDay ? date : row.firstPlannedDate,
      carriedCount: newDay ? 0 : row.carriedCount,
    },
    row.updatedAt,
  );
  if (move.sphereIds) await replaceTaskSpheres(id, move.sphereIds);
}

/** Archive: sets deletedAt soft-delete marker (same as Delete in app); row stays in DB. */
export async function archiveTask(id: string, now = new Date()) {
  const [row] = await appDb().select().from(tasks).where(eq(tasks.id, id));
  if (!row) throw new Refusal("No task with that id.");
  if (row.deletedAt) throw new Refusal("This task is already archived.");
  const result = await removeRecord("tasks", id, row.updatedAt, now);
  if (!result.ok) throw new Refusal("This task was just changed. Read again and retry.");
}

/** Restore from archive: clears deletedAt while preserving all other task fields. */
export async function restoreTask(id: string, now = new Date()) {
  const db = appDb();
  const [restored] = await db
    .update(tasks)
    .set({ deletedAt: null, updatedAt: now })
    .where(and(eq(tasks.id, id), isNotNull(tasks.deletedAt)))
    .returning({ id: tasks.id });
  if (restored) return;
  const [live] = await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, id));
  throw new Refusal(live ? "This task is not archived." : "No task with that id.");
}

export type HabitAnswer = { habitId: string; date?: Day; done?: boolean; value?: number };

/** Mark a habit for a day — matches tapping it in the app. */
export async function markHabit({ habitId, date = today(), done, value }: HabitAnswer) {
  if (date > today()) throw new Refusal("Cannot mark a habit for a future day.");
  const db = appDb();
  const [row] = await db
    .select()
    .from(habits)
    .where(and(eq(habits.id, habitId), isNull(habits.deletedAt)));
  const habit = row && habitPlanOn(row, date);
  if (!habit || habit.archived) throw new Refusal("No habit with that id.");

  let patch: { value: number; slip: boolean };
  if (habit.kind === "yesno") {
    if (done === undefined) throw new Refusal("This is a yes/no habit: pass done.");
    patch = { value: done ? habit.goal || 1 : 0, slip: false };
  } else {
    if (value === undefined) throw new Refusal("This habit uses a number: pass value.");
    patch = markPatch(habit, value);
  }

  const [mark] = await db
    .select()
    .from(habitMarks)
    .where(and(eq(habitMarks.habitId, habitId), eq(habitMarks.day, date)));
  await save(
    "habitMarks",
    { id: mark?.id ?? habitMarkId(habitId, date), habitId, day: date, ...patch },
    mark?.updatedAt ?? null,
  );
}
