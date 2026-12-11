// Что агент может менять (#43, решение 02.12): добавить дело, отметить сделанным, перенести
// на другой день, в другой проект или сферу, отметить привычку. С #272 (решение 10.12) — ещё
// убрать дело в архив и вернуть оттуда. Стереть насовсем агент не может.
// Пишем теми же функциями, что и экраны, чтобы дело от агента ничем не отличалось.
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { type CollName, collections, type Draft, type Row } from "~/data/collections";
import { appDb } from "~/db/client";
import { habitMarks, habits, projects, spheres, tasks } from "~/db/schema";
import { type Day, today } from "~/lib/dates";
import { habitMarkId, markPatch } from "~/lib/habits";
import { newId } from "~/lib/id";
import { repeatShownOn, seriesOver, toggleDay } from "~/lib/repeat";
import { nextOrderInPart } from "~/lib/task-sheet";
import type { PartKey } from "~/lib/today-board";
import { listRecords, removeRecord, saveRecord } from "~/server/records";
import { replaceTaskSpheres } from "~/server/task-spheres";

/** Отказ, который агенту можно показать словами. */
export class Refusal extends Error {}

async function save<C extends CollName>(coll: C, draft: Draft<C>, known: Date | null) {
  const checked = collections[coll].record.parse(draft) as { id: string };
  const result = await saveRecord(coll, checked, known);
  if (!result.ok) throw new Refusal("Эту запись только что изменили. Прочитай заново и повтори.");
}

async function liveTask(id: string): Promise<Row<"tasks">> {
  const [row] = await appDb()
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)));
  if (!row) throw new Refusal("Нет дела с таким id.");
  return row;
}

async function checkProject(id: string | null | undefined) {
  if (!id) return;
  const [row] = await appDb()
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)));
  if (!row) throw new Refusal("Нет проекта с таким id. Список — в list_projects.");
}

async function checkSpheres(ids: readonly string[] | undefined) {
  if (!ids?.length) return;
  const found = await appDb()
    .select({ id: spheres.id })
    .from(spheres)
    .where(and(inArray(spheres.id, [...ids]), isNull(spheres.deletedAt)));
  if (found.length !== new Set(ids).size) {
    throw new Refusal("Нет сферы с таким id. Список — в list_spheres.");
  }
}

/** Запись без полей, которые ставит сервер. */
function draftOf(row: Row<"tasks">): Draft<"tasks"> {
  const { createdAt: _c, updatedAt: _u, deletedAt: _d, ...draft } = row;
  return draft;
}

export type NewTask = {
  title: string;
  note?: string;
  date?: Day | null;
  part?: PartKey;
  projectId?: string | null;
  sphereIds?: string[];
};

export async function addTask(input: NewTask): Promise<string> {
  await checkProject(input.projectId);
  await checkSpheres(input.sphereIds);
  const id = newId();
  const date = input.date ?? null;
  const dayPart = input.part ?? "any";
  await save(
    "tasks",
    {
      id,
      title: input.title,
      note: input.note ?? "",
      projectId: input.projectId ?? null,
      date,
      dayPart,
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

/** Дело с повтором (#84): отмечается сегодняшний раз, как тап по кружку в приложении. */
async function setRepeatDoneToday(row: Row<"tasks">, done: boolean, now: Date) {
  const day = today(now);
  if (!repeatShownOn(row, day)) throw new Refusal("У этого дела с повтором сегодня нет раза.");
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
  projectId?: string | null;
  sphereIds?: string[];
};

/** Перенести: на другой день или часть дня, в другой проект, в другие сферы. */
export async function moveTask(id: string, move: TaskMove) {
  const row = await liveTask(id);
  if (row.repeat) {
    throw new Refusal(
      "Это дело с повтором: перенести один раз или поменять повтор можно только в приложении.",
    );
  }
  await checkProject(move.projectId);
  await checkSpheres(move.sphereIds);

  const date = move.date === undefined ? row.date : move.date;
  const dayPart = move.part ?? row.dayPart;
  const newDay = date !== row.date;
  const newPlace = newDay || dayPart !== row.dayPart;
  await save(
    "tasks",
    {
      ...draftOf(row),
      date,
      dayPart,
      projectId: move.projectId === undefined ? row.projectId : move.projectId,
      order: newPlace ? nextOrderInPart(await listRecords("tasks"), date, dayPart, id) : row.order,
      // Перенос руками начинает счёт автопереносов заново — как в шторке дела.
      firstPlannedDate: newDay ? date : row.firstPlannedDate,
      carriedCount: newDay ? 0 : row.carriedCount,
    },
    row.updatedAt,
  );
  if (move.sphereIds) await replaceTaskSpheres(id, move.sphereIds);
}

/** В архив — та же пометка «удалено», что ставит «Удалить» в приложении. Запись остаётся. */
export async function archiveTask(id: string, now = new Date()) {
  const [row] = await appDb().select().from(tasks).where(eq(tasks.id, id));
  if (!row) throw new Refusal("Нет дела с таким id.");
  if (row.deletedAt) throw new Refusal("Это дело уже в архиве.");
  const result = await removeRecord("tasks", id, row.updatedAt, now);
  if (!result.ok) throw new Refusal("Это дело только что изменили. Прочитай заново и повтори.");
}

/** Вернуть из архива: снять пометку «удалено». Остальное в деле — как было до архива. */
export async function restoreTask(id: string, now = new Date()) {
  const db = appDb();
  const [restored] = await db
    .update(tasks)
    .set({ deletedAt: null, updatedAt: now })
    .where(and(eq(tasks.id, id), isNotNull(tasks.deletedAt)))
    .returning({ id: tasks.id });
  if (restored) return;
  const [live] = await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, id));
  throw new Refusal(live ? "Это дело не в архиве." : "Нет дела с таким id.");
}

export type HabitAnswer = { habitId: string; date?: Day; done?: boolean; value?: number };

/** Отметить привычку за день — так же, как нажатие на неё в приложении. */
export async function markHabit({ habitId, date = today(), done, value }: HabitAnswer) {
  if (date > today()) throw new Refusal("Привычку нельзя отметить за будущий день.");
  const db = appDb();
  const [habit] = await db
    .select()
    .from(habits)
    .where(and(eq(habits.id, habitId), isNull(habits.deletedAt)));
  if (!habit || habit.archived) throw new Refusal("Нет привычки с таким id.");

  let patch: { value: number; slip: boolean };
  if (habit.kind === "yesno") {
    if (done === undefined) throw new Refusal("Это привычка «да/нет»: передай done.");
    // У «бросить» отмечают срыв, у «завести» — что получилось.
    patch =
      habit.dir === "quit"
        ? { value: done ? 0 : 1, slip: !done }
        : { value: done ? habit.goal || 1 : 0, slip: false };
  } else {
    if (value === undefined) throw new Refusal("У этой привычки считают число: передай value.");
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
