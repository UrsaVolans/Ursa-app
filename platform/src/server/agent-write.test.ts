// Agent task archive (#272) against a live database. Requires Postgres and DATABASE_URL
// (from .env locally or service in CI). Fictitious records only; rows created by the test are deleted afterward.
import { afterAll, describe, expect, test } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import { appDb } from "~/db/client";
import { tasks } from "~/db/schema";
import { loadAgentData } from "./agent-data";
import { addTask, archiveTask, moveTask, Refusal, restoreTask, setTaskDone } from "./agent-write";
import { dayView, inboxView, searchTasks } from "~/lib/agent-view";

const hasDb = !!process.env.DATABASE_URL;
const DAY = "2031-03-14";
const created: string[] = [];

async function newTask(title: string, date: string | null = DAY) {
  const id = await addTask({ title, date });
  created.push(id);
  return id;
}

const row = async (id: string) => (await appDb().select().from(tasks).where(eq(tasks.id, id)))[0];

const refusal = (p: Promise<unknown>) =>
  p.then(
    () => "",
    (e: unknown) => (e instanceof Refusal ? e.message : `не отказ: ${String(e)}`),
  );

describe.skipIf(!hasDb)("task archive for agents", () => {
  afterAll(async () => {
    if (created.length) await appDb().delete(tasks).where(inArray(tasks.id, created));
  });

  test("archiving hides task from day and Someday; restoring brings it back", async () => {
    const dated = await newTask("Выдуманное дело на день");
    const someday = await newTask("Выдуманное дело без даты", null);

    await archiveTask(dated);
    await archiveTask(someday);
    let data = await loadAgentData();
    expect(dayView(data, DAY).tasks.map((t) => t.id)).not.toContain(dated);
    expect(inboxView(data).someday.map((t) => t.id)).not.toContain(someday);
    const archive = searchTasks(data, { archived: true, query: "Выдуманное дело" });
    expect(archive.tasks.map((t) => t.id)).toEqual(expect.arrayContaining([dated, someday]));

    await restoreTask(dated);
    await restoreTask(someday);
    data = await loadAgentData();
    expect(dayView(data, DAY).tasks.map((t) => t.id)).toContain(dated);
    expect(inboxView(data).someday.map((t) => t.id)).toContain(someday);
    expect(searchTasks(data, { archived: true, query: "Выдуманное дело" }).total).toBe(0);
  });

  test("archived record stays in DB with original id, date, and status", async () => {
    const id = await newTask("Выдуманное сделанное дело");
    await setTaskDone(id, true);
    await archiveTask(id);
    const archived = await row(id);
    expect(archived).toMatchObject({ id, date: DAY, status: "done" });
    expect(archived!.deletedAt).not.toBeNull();

    await restoreTask(id);
    expect(await row(id)).toMatchObject({ id, date: DAY, status: "done", deletedAt: null });
  });

  test("archived task cannot be modified until restored; repeat returns clear refusal", async () => {
    const id = await newTask("Выдуманное дело для отказов");
    expect(await refusal(restoreTask(id))).toBe("This task is not archived.");
    await archiveTask(id);
    expect(await refusal(archiveTask(id))).toBe("This task is already archived.");
    expect(await refusal(archiveTask("net-takogo-dela-272"))).toBe("No task with that id.");
    expect(await refusal(setTaskDone(id, true))).toBe("No task with that id.");
    expect(await refusal(moveTask(id, { date: null }))).toBe("No task with that id.");
    expect(await refusal(restoreTask("net-takogo-dela-272"))).toBe("No task with that id.");
  });
});

describe.skipIf(!hasDb)("time of a task for agents (#665)", () => {
  afterAll(async () => {
    if (created.length) await appDb().delete(tasks).where(inArray(tasks.id, created));
  });
  const newVisit = async () => {
    const id = await addTask({ title: "Fictitious visit", date: DAY, time: "14:30" });
    created.push(id);
    return id;
  };

  test("a new task with a time stands in the part of that time, and get_day shows it", async () => {
    const id = await newVisit();
    const seen = dayView(await loadAgentData(), DAY).tasks.find((t) => t.id === id);
    expect(seen).toMatchObject({ time: "14:30", part: "Day" });
  });

  test("a part without a time clears it; another date keeps it; no date clears it", async () => {
    const id = await newVisit();
    await moveTask(id, { date: "2031-03-15" });
    expect(await row(id)).toMatchObject({ date: "2031-03-15", dayPart: "day", time: "14:30" });
    await moveTask(id, { part: "evening" });
    expect(await row(id)).toMatchObject({ dayPart: "evening", time: null });
    await moveTask(id, { time: "09:00" });
    expect(await row(id)).toMatchObject({ dayPart: "morning", time: "09:00" });
    await moveTask(id, { time: null });
    expect(await row(id)).toMatchObject({ dayPart: "morning", time: null });
    await moveTask(id, { time: "09:00" });
    await moveTask(id, { date: null });
    expect(await row(id)).toMatchObject({ date: null, dayPart: "morning", time: null });
  });

  test("a contradiction is refused and nothing changes", async () => {
    const id = await newVisit();
    expect(await refusal(moveTask(id, { time: "19:00", part: "day" }))).toContain('"evening"');
    expect(await refusal(moveTask(id, { time: "19:00", date: null }))).toContain("needs a date");
    expect(await refusal(addTask({ title: "Fictitious", time: "19:00" }))).toContain(
      "needs a date",
    );
    expect(await row(id)).toMatchObject({ date: DAY, dayPart: "day", time: "14:30" });
  });
});
