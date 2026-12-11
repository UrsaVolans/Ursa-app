// Архив дел для агентов (#272) в настоящей базе. Нужен Postgres и DATABASE_URL (на маке — из .env,
// в CI — сервис). Записи только выдуманные; после теста стираются те, что тест создал.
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

describe.skipIf(!hasDb)("архив дел для агентов", () => {
  afterAll(async () => {
    if (created.length) await appDb().delete(tasks).where(inArray(tasks.id, created));
  });

  test("в архиве дело пропадает из дня и «Когда-нибудь», после возврата — снова там", async () => {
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

  test("запись остаётся в базе: номер, дата и статус — как до архива", async () => {
    const id = await newTask("Выдуманное сделанное дело");
    await setTaskDone(id, true);
    await archiveTask(id);
    const archived = await row(id);
    expect(archived).toMatchObject({ id, date: DAY, status: "done" });
    expect(archived!.deletedAt).not.toBeNull();

    await restoreTask(id);
    expect(await row(id)).toMatchObject({ id, date: DAY, status: "done", deletedAt: null });
  });

  test("дело из архива нельзя менять, пока его не вернули; повтор — понятный отказ", async () => {
    const id = await newTask("Выдуманное дело для отказов");
    expect(await refusal(restoreTask(id))).toBe("Это дело не в архиве.");
    await archiveTask(id);
    expect(await refusal(archiveTask(id))).toBe("Это дело уже в архиве.");
    expect(await refusal(archiveTask("net-takogo-dela-272"))).toBe("Нет дела с таким id.");
    expect(await refusal(setTaskDone(id, true))).toBe("Нет дела с таким id.");
    expect(await refusal(moveTask(id, { date: null }))).toBe("Нет дела с таким id.");
    expect(await refusal(restoreTask("net-takogo-dela-272"))).toBe("Нет дела с таким id.");
  });
});
