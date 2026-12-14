// Fictitious seed data for the local database: `bun run db:seed`.
// There is no real user data here and there must never be. Running it again duplicates nothing.
import { eq } from "drizzle-orm";
import { getDb } from "./client";
import * as t from "./schema";

const DAY_START_H = 4;
const ymd = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki" }).format(
    new Date(d.getTime() - DAY_START_H * 3600e3),
  );
const shift = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const today = ymd(new Date());
const year = Number(today.slice(0, 4));

const COLORS = [
  "#F08A3C",
  "#4CC38A",
  "#3CC4E8",
  "#8B6CF0",
  "#F06CA8",
  "#F2B730",
  "#4C8DF0",
  "#F0605A",
];
const CLASSIC = [
  ["Семья и друзья", "people", "близкие, друзья, общение"],
  ["Партнёр", "heart", "отношения, время вдвоём"],
  ["Карьера", "case", "работа, поиск работы, учёба для работы"],
  ["Финансы", "coin", "деньги, бюджет, накопления"],
  ["Здоровье", "leaf", "тело, сон, питание, движение"],
  ["Дом", "home", "быт, уют, порядок"],
  ["Досуг и творчество", "smile", "хобби, творчество, игры"],
  ["Личностный рост", "sprout", "развитие, обучение, осознанность"],
] as const;
const sid = (i: number) => `seed-sphere-${i + 1}`;

const { db, sql } = getDb();
try {
  await db.transaction(async (tx) => {
    await tx
      .insert(t.spheres)
      .values(
        CLASSIC.map(([title, icon, includes], i) => ({
          id: sid(i),
          title,
          icon,
          includes,
          color: COLORS[i],
          order: i + 1,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(t.projects)
      .values([
        {
          id: "seed-project-garden",
          title: "Огород на балконе",
          icon: "sprout",
          vision: "Свежая зелень к лету",
          year,
          deadline: `${year}-12-20`,
          links: [{ url: "https://example.com", title: "Example" }],
          order: 1,
        },
        {
          id: "seed-project-course",
          title: "Курс акварели",
          icon: "smile",
          year,
          status: "frozen",
          order: 2,
        },
      ])
      .onConflictDoNothing();
    await tx
      .insert(t.projectSpheres)
      .values([
        { projectId: "seed-project-garden", sphereId: sid(5) },
        { projectId: "seed-project-garden", sphereId: sid(4), position: 1 },
        { projectId: "seed-project-course", sphereId: sid(6) },
      ])
      .onConflictDoNothing();

    await tx
      .insert(t.milestones)
      .values([
        {
          id: "seed-ms-1",
          projectId: "seed-project-garden",
          title: "Купить ящики",
          order: 1,
          achieved: shift(today, -3),
        },
        { id: "seed-ms-2", projectId: "seed-project-garden", title: "Первый урожай", order: 2 },
      ])
      .onConflictDoNothing();

    await tx
      .insert(t.tasks)
      .values([
        {
          id: "seed-task-1",
          title: "Полить рассаду",
          note: "Сверить полив с https://example.com/garden",
          date: today,
          dayPart: "morning",
          order: 1,
          projectId: "seed-project-garden",
          firstPlannedDate: today,
        },
        {
          id: "seed-task-2",
          title: "Позвонить другу",
          date: today,
          dayPart: "evening",
          order: 1,
          firstPlannedDate: shift(today, -2),
          // Shifted forward twice automatically — displays "перенесено 2×" in row caption (Variant 2)
          carriedCount: 2,
        },
        {
          id: "seed-task-3",
          title: "Оплатить счёт за свет",
          date: today,
          dayPart: "day",
          order: 1,
          status: "done",
          doneAt: new Date(),
          firstPlannedDate: today,
        },
        {
          id: "seed-task-4",
          title: "Разобрать полку",
          date: shift(today, 1),
          dayPart: "any",
          order: 1,
          firstPlannedDate: shift(today, 1),
        },
        {
          id: "seed-task-5",
          title: "Идея: купить лампу для рассады",
          note: "Сравнить https://example.com",
          order: 1,
        },
      ])
      .onConflictDoNothing();
    await tx
      .update(t.projects)
      .set({ nextTaskId: "seed-task-1" })
      .where(eq(t.projects.id, "seed-project-garden"));
    await tx
      .insert(t.taskSpheres)
      .values([
        { taskId: "seed-task-1", sphereId: sid(5) },
        { taskId: "seed-task-2", sphereId: sid(0) },
        { taskId: "seed-task-3", sphereId: sid(3) },
        { taskId: "seed-task-4", sphereId: sid(5) },
      ])
      .onConflictDoNothing();
    await tx
      .insert(t.timeEntries)
      .values([
        { taskId: "seed-task-3", day: today, minutes: 15 },
        { taskId: "seed-task-1", day: today, minutes: 30 },
      ])
      .onConflictDoNothing();

    await tx
      .insert(t.habits)
      .values([
        {
          id: "seed-habit-water",
          title: "Вода",
          kind: "count",
          goal: 8,
          color: COLORS[2],
          dayPart: "any",
          order: 1,
          startDate: shift(today, -14),
        },
        {
          id: "seed-habit-walk",
          title: "Прогулка",
          kind: "time",
          goal: 30,
          unit: "мин",
          color: COLORS[1],
          dayPart: "evening",
          order: 2,
          startDate: shift(today, -14),
        },
        {
          id: "seed-habit-sugar",
          title: "Без сладкого",
          kind: "yesno",
          dir: "quit",
          color: COLORS[7],
          weekdays: [0, 1, 2, 3, 4],
          order: 3,
          startDate: shift(today, -14),
        },
      ])
      .onConflictDoNothing();
    await tx
      .insert(t.habitSpheres)
      .values([
        { habitId: "seed-habit-water", sphereId: sid(4) },
        { habitId: "seed-habit-walk", sphereId: sid(4) },
      ])
      .onConflictDoNothing();
    await tx
      .insert(t.habitMarks)
      .values([
        { id: `seed-habit-water_${today}`, habitId: "seed-habit-water", day: today, value: 3 },
        {
          id: `seed-habit-walk_${shift(today, -1)}`,
          habitId: "seed-habit-walk",
          day: shift(today, -1),
          value: 45,
        },
        {
          id: `seed-habit-sugar_${shift(today, -2)}`,
          habitId: "seed-habit-sugar",
          day: shift(today, -2),
          slip: true,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(t.projectNotes)
      .values([
        {
          id: "seed-note-1",
          projectId: "seed-project-garden",
          date: shift(today, -3),
          text: "Ящики пришли, земля — завтра.",
        },
      ])
      .onConflictDoNothing();

    await tx.insert(t.settings).values({ id: "main", spheresSetup: true }).onConflictDoNothing();
  });

  const counts = await sql`
    select 'spheres' as t, count(*) from ursa.spheres union all
    select 'projects', count(*) from ursa.projects union all
    select 'tasks', count(*) from ursa.tasks union all
    select 'habits', count(*) from ursa.habits union all
    select 'habit_marks', count(*) from ursa.habit_marks`;
  console.log(`Тестовые данные на ${today}:`, counts.map((r) => `${r.t} ${r.count}`).join(", "));
} finally {
  await sql.end();
}
