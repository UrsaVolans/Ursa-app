// Turning an entry into another kind (#694) in a single transaction. Requires Postgres and DATABASE_URL.
// Fictitious records only, with test-694-… IDs; deleted after the test.
import { afterAll, describe, expect, test } from "bun:test";
import { eq, like } from "drizzle-orm";
import type { CollName, Draft, Row } from "~/data/collections";
import { appDb } from "~/db/client";
import {
  dayLogs,
  habitMarks,
  habits,
  habitSpheres,
  ideas,
  spheres,
  taskSpheres,
  tasks,
  timeEntries,
} from "~/db/schema";
import { addDays, today } from "~/lib/dates";
import { habitMarkId } from "~/lib/habits";
import { listRecords, saveRecord } from "./records";
import { turnBack, turnInto } from "./turn-into";

const hasDb = !!process.env.DATABASE_URL;
const P = `test-694-${Date.now().toString(36)}`;
const TODAY = today();
const SPHERE = `${P}-sphere`;

const taskOf = (id: string) =>
  ({
    id,
    title: "Fictitious visit",
    note: "By bus",
    date: TODAY,
    dayPart: "day",
    status: "open",
  }) as Draft<"tasks">;
const habitOf = (id: string) =>
  ({
    id,
    title: "Fictitious walk",
    kind: "yesno",
    dir: "build",
    goal: 1,
    unit: "",
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    dayPart: "any",
    color: "#7aa2f7",
    sphereIds: [SPHERE],
    startDate: addDays(TODAY, -10),
  }) as Draft<"habits">;
const noteOf = (id: string) =>
  ({ id, day: TODAY, time: "10:00", text: "Fictitious thought" }) as Draft<"dayLogs">;

async function make<C extends CollName>(coll: C, record: Draft<C>) {
  const res = await saveRecord(coll, record as never, null, new Date(Date.now() - 1000));
  if (!res.ok) throw new Error("not saved");
  return res.record as Row<C>;
}
const find = async <C extends CollName>(coll: C, id: string) =>
  (await listRecords(coll)).find((r) => r.id === id);

describe.skipIf(!hasDb)("turning an entry into another kind (#694)", () => {
  afterAll(async () => {
    const db = appDb();
    await db.delete(timeEntries).where(like(timeEntries.taskId, `${P}%`));
    await db.delete(taskSpheres).where(like(taskSpheres.taskId, `${P}%`));
    await db.delete(habitSpheres).where(like(habitSpheres.habitId, `${P}%`));
    await db.delete(habitMarks).where(like(habitMarks.habitId, `${P}%`));
    await db.delete(tasks).where(like(tasks.id, `${P}%`));
    await db.delete(habits).where(like(habits.id, `${P}%`));
    await db.delete(dayLogs).where(like(dayLogs.id, `${P}%`));
    await db.delete(ideas).where(like(ideas.id, `${P}%`));
    await db.delete(spheres).where(like(spheres.id, `${P}%`));
  });

  test("task → habit and back: the task goes, the habit has its spheres; Undo restores", async () => {
    await make("spheres", {
      id: SPHERE,
      title: "Fictitious",
      icon: "leaf",
      color: "#7aa2f7",
    } as Draft<"spheres">);
    const task = await make("tasks", taskOf(`${P}-t1`));
    const from = { coll: "tasks", id: task.id, knownUpdatedAt: task.updatedAt } as const;
    const res = await turnInto(from, { coll: "habits", record: habitOf(`${P}-h1`) }, []);
    if (!res.ok) throw new Error(res.code);
    expect((await find("tasks", task.id))?.deletedAt).toBeTruthy();
    expect((await find("habits", `${P}-h1`))?.sphereIds).toEqual([SPHERE]);

    const back = { coll: "tasks", record: taskOf(task.id), knownUpdatedAt: res.at } as const;
    const made = { coll: "habits", id: `${P}-h1`, knownUpdatedAt: res.at } as const;
    expect((await turnBack(made, back)).ok).toBe(true);
    expect(await find("tasks", task.id)).toMatchObject({ deletedAt: null, status: "open" });
    expect((await find("habits", `${P}-h1`))?.deletedAt).toBeTruthy();
  });

  test("idea → task and back: the idea stays with the task it became; Undo returns it (#625)", async () => {
    const record = { id: `${P}-i1`, day: "2026-10-08", text: "Fictitious map" };
    const idea = await make("ideas", record as Draft<"ideas">);
    const from = { coll: "ideas", id: idea.id, knownUpdatedAt: idea.updatedAt } as const;
    const res = await turnInto(from, { coll: "tasks", record: taskOf(`${P}-ti`) }, []);
    if (!res.ok) throw new Error(res.code);
    expect(await find("ideas", idea.id)).toMatchObject({
      deletedAt: null,
      grownKind: "task",
      grownId: `${P}-ti`,
    });
    // A second tap with the old copy makes no second task
    const again = await turnInto(from, { coll: "tasks", record: taskOf(`${P}-ti2`) }, []);
    expect(again).toEqual({ ok: false, code: "conflict" });
    expect(await find("tasks", `${P}-ti2`)).toBeUndefined();

    const back = {
      coll: "ideas",
      record: { ...record, grownKind: null, grownId: null, keptDay: null },
      knownUpdatedAt: res.at,
    } as const;
    const made = { coll: "tasks", id: `${P}-ti`, knownUpdatedAt: res.at } as const;
    expect((await turnBack(made, back)).ok).toBe(true);
    expect(await find("ideas", idea.id)).toMatchObject({ grownKind: null, grownId: null });
    expect((await find("tasks", `${P}-ti`))?.deletedAt).toBeTruthy();
  });

  test("a task with time keeps its minutes", async () => {
    const task = await make("tasks", taskOf(`${P}-t2`));
    await appDb().insert(timeEntries).values({ taskId: task.id, day: TODAY, minutes: 25 });
    const from = { coll: "tasks", id: task.id, knownUpdatedAt: task.updatedAt } as const;
    expect((await turnInto(from, { coll: "dayLogs", record: noteOf(`${P}-n2`) }, [])).ok).toBe(
      true,
    );
    expect(await find("tasks", task.id)).toMatchObject({ status: "cancelled", deletedAt: null });
    const [time] = await appDb().select().from(timeEntries).where(eq(timeEntries.taskId, task.id));
    expect(time).toMatchObject({ minutes: 25, deletedAt: null });
  });

  test("habit → task: the habit is archived with its marks", async () => {
    const habit = await make("habits", habitOf(`${P}-h3`));
    const yesterday = addDays(TODAY, -1);
    await make("habitMarks", {
      id: habitMarkId(habit.id, yesterday),
      habitId: habit.id,
      day: yesterday,
      value: 1,
      slip: false,
    } as Draft<"habitMarks">);
    const from = { coll: "habits", id: habit.id, knownUpdatedAt: habit.updatedAt } as const;
    const made = { coll: "tasks", record: taskOf(`${P}-t3`) } as const;
    const res = await turnInto(from, made, [SPHERE]);
    if (!res.ok) throw new Error(res.code);
    expect(await find("habits", habit.id)).toMatchObject({ archived: true, endDate: yesterday });
    expect((await find("habitMarks", habitMarkId(habit.id, yesterday)))?.deletedAt).toBeNull();
    const links = await appDb()
      .select()
      .from(taskSpheres)
      .where(eq(taskSpheres.taskId, `${P}-t3`));
    expect(links.map((l) => l.sphereId)).toEqual([SPHERE]);

    const back = {
      coll: "habits",
      record: { ...habitOf(habit.id), archived: false, endDate: null },
      knownUpdatedAt: res.at,
    } as const;
    const undone = await turnBack({ coll: "tasks", id: `${P}-t3`, knownUpdatedAt: res.at }, back);
    expect(undone.ok).toBe(true);
    expect(await find("habits", habit.id)).toMatchObject({ archived: false, sphereIds: [SPHERE] });
  });

  test("changed on another device: nothing is written", async () => {
    const note = await make("dayLogs", noteOf(`${P}-n4`));
    const stale = new Date(note.updatedAt.getTime() - 1);
    const from = { coll: "dayLogs", id: note.id, knownUpdatedAt: stale } as const;
    const res = await turnInto(from, { coll: "tasks", record: taskOf(`${P}-t4`) }, []);
    expect(res).toEqual({ ok: false, code: "conflict" });
    expect(await find("tasks", `${P}-t4`)).toBeUndefined();
    expect((await find("dayLogs", note.id))?.deletedAt).toBeNull();
  });

  test("the new record fails: the old one stays", async () => {
    const note = await make("dayLogs", noteOf(`${P}-n5`));
    await make("tasks", taskOf(`${P}-t5`));
    const from = { coll: "dayLogs", id: note.id, knownUpdatedAt: note.updatedAt } as const;
    const taken = turnInto(from, { coll: "tasks", record: taskOf(`${P}-t5`) }, []);
    await expect(taken).rejects.toThrow();
    expect((await find("dayLogs", note.id))?.deletedAt).toBeNull();
  });
});
