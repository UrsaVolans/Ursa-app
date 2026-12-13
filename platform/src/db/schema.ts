// Таблицы Урсы в схеме ursa (П2). Источник — docs/data-schema.md и то, что реально пишет прототип (app/js).
// Номера записей — строки из прототипа (uuid или свои), поэтому text, а не uuid: при переносе они не меняются.
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { RepeatRule } from "~/lib/repeat";
import { stamp, ursa } from "./pg";

export { ursa };
export * from "./oauth-schema";

/** Общие поля каждой записи: постоянный номер, создано / изменено, удаление — пометкой. */
const record = {
  id: text().primaryKey(),
  createdAt: stamp().notNull().defaultNow(),
  updatedAt: stamp()
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
  deletedAt: stamp(),
};

/** День вида 2026-11-27 по времени Финляндии (новый день — с 4:00). */
const day = () => date({ mode: "string" });

/** Порядок в каждой группировке «Сегодня»: части дня / сферы / проекты / «Сейчас и Потом». */
const orders = {
  order: doublePrecision(),
  orderS: doublePrecision(),
  orderP: doublePrecision(),
  orderN: doublePrecision(),
};

export type DayPart = "morning" | "day" | "evening" | "any";
export type ProjectStatus = "active" | "frozen" | "done" | "closed" | "cancelled";
export type TaskStatus = "open" | "done" | "cancelled";
export type HabitKind = "yesno" | "time" | "count" | "amount";
export type HabitDir = "build" | "quit";
export type ProjectLink = { url: string; title: string };

export const spheres = ursa.table(
  "spheres",
  {
    ...record,
    title: text().notNull(),
    includes: text().notNull().default(""),
    vision: text().notNull().default(""),
    color: text().notNull(),
    icon: text().notNull(),
    order: doublePrecision(),
    archived: boolean().notNull().default(false),
    // Самооценка сферы 1–10 (Variant 2, колесо баланса): как я сейчас её ощущаю; пусто — не оценивала.
    rating: smallint(),
    ratedAt: stamp(),
  },
  (t) => [check("spheres_rating_range", sql`${t.rating} between 1 and 10`)],
);

export const projects = ursa.table(
  "projects",
  {
    ...record,
    title: text().notNull(),
    vision: text().notNull().default(""),
    icon: text(),
    // Сжатая картинка (data URL) или ссылка, как в прототипе.
    cover: text(),
    year: integer(),
    deadline: day(),
    status: text().$type<ProjectStatus>().notNull().default("active"),
    nextTaskId: text().references((): AnyPgColumn => tasks.id, { onDelete: "set null" }),
    links: jsonb().$type<ProjectLink[]>().notNull().default([]),
    obsidianNote: text().notNull().default(""),
    order: doublePrecision(),
    closedAt: stamp(),
  },
  (t) => [index().on(t.year)],
);

export const projectSpheres = ursa.table(
  "project_spheres",
  {
    projectId: text()
      .notNull()
      .references(() => projects.id),
    sphereId: text()
      .notNull()
      .references(() => spheres.id),
    // Первая сфера — главная (её значок на карточке).
    position: smallint().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.sphereId] }), index().on(t.sphereId)],
);

export const milestones = ursa.table(
  "milestones",
  {
    ...record,
    projectId: text()
      .notNull()
      .references(() => projects.id),
    title: text().notNull(),
    order: doublePrecision(),
    achieved: day(),
  },
  (t) => [index().on(t.projectId)],
);

export const tasks = ursa.table(
  "tasks",
  {
    ...record,
    title: text().notNull(),
    note: text().notNull().default(""),
    projectId: text().references(() => projects.id),
    date: day(),
    dayPart: text().$type<DayPart>().notNull().default("any"),
    ...orders,
    status: text().$type<TaskStatus>().notNull().default("open"),
    doneAt: stamp(),
    // Оценка 0–100, только у сделанного (задача 12).
    rating: smallint(),
    // Для автопереноса: первая плановая дата и сколько раз переносилось.
    firstPlannedDate: day(),
    carriedCount: integer().notNull().default(0),
    // День «Сейчас»: дело в «Сейчас», пока он совпадает с датой дела.
    nowDay: day(),
    // Повтор (#84): правило; разы считаются от date, копиями не хранятся.
    repeat: jsonb().$type<RepeatRule>(),
    // Сделанные разы повтора и перенесённые (в свой день не показываются).
    repeatDone: day().array().notNull().default([]),
    repeatSkip: day().array().notNull().default([]),
  },
  (t) => [index().on(t.date), index().on(t.projectId)],
);

export const taskSpheres = ursa.table(
  "task_spheres",
  {
    taskId: text()
      .notNull()
      .references(() => tasks.id),
    sphereId: text()
      .notNull()
      .references(() => spheres.id),
    position: smallint().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.sphereId] }), index().on(t.sphereId)],
);

/** Время по делам: одна запись на дело в день. В прототипе — помесячные записи timeLogs. */
export const timeEntries = ursa.table(
  "time_entries",
  {
    taskId: text()
      .notNull()
      .references(() => tasks.id),
    day: day().notNull(),
    minutes: integer().notNull(),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    deletedAt: record.deletedAt,
  },
  (t) => [primaryKey({ columns: [t.taskId, t.day] }), index().on(t.day)],
);

export const habits = ursa.table("habits", {
  ...record,
  title: text().notNull(),
  kind: text().$type<HabitKind>().notNull(),
  dir: text().$type<HabitDir>().notNull().default("build"),
  // Дневная цель: минуты / разы / количество; для да/нет — 1. У «бросить» со счётом — «не больше».
  goal: doublePrecision().notNull().default(1),
  unit: text().notNull().default(""),
  // Сколько добавляет тап; пусто — по умолчанию (15 мин, 1 раз, у количества — ввод).
  step: doublePrecision(),
  // 0 = пн … 6 = вс
  weekdays: smallint().array().notNull().default([0, 1, 2, 3, 4, 5, 6]),
  dayPart: text().$type<DayPart>().notNull().default("any"),
  color: text().notNull(),
  projectId: text().references(() => projects.id),
  archived: boolean().notNull().default(false),
  // «Учитывать в балансе» (#151). Пусто — по типу: «создать» — да, «бросить» — нет.
  inBalance: boolean(),
  ...orders,
  nowDay: day(),
  // Видна с startDate по endDate включительно.
  startDate: day(),
  endDate: day(),
});

export const habitSpheres = ursa.table(
  "habit_spheres",
  {
    habitId: text()
      .notNull()
      .references(() => habits.id),
    sphereId: text()
      .notNull()
      .references(() => spheres.id),
    position: smallint().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.habitId, t.sphereId] }), index().on(t.sphereId)],
);

/** Отметка привычки: одна на привычку в день, номер — `<привычка>_<день>`, как в прототипе. */
export const habitMarks = ursa.table(
  "habit_marks",
  {
    ...record,
    habitId: text()
      .notNull()
      .references(() => habits.id),
    day: day().notNull(),
    value: doublePrecision().notNull().default(0),
    // Срыв — для «бросить».
    slip: boolean().notNull().default(false),
  },
  (t) => [uniqueIndex().on(t.habitId, t.day), index().on(t.day)],
);

/** Фото отдельно от заметок, чтобы лента не таскала картинки (#199). */
export const photos = ursa.table("photos", {
  ...record,
  // Сжатая картинка (data URL), как в прототипе.
  data: text().notNull(),
});

export const projectNotes = ursa.table(
  "project_notes",
  {
    ...record,
    projectId: text()
      .notNull()
      .references(() => projects.id),
    date: day().notNull(),
    text: text().notNull(),
    photoId: text().references(() => photos.id),
  },
  (t) => [index().on(t.projectId, t.date)],
);

/** Заметки дня (#48): короткие записи в течение дня, отдельно от дневника (#158). */
export const dayLogs = ursa.table(
  "day_logs",
  {
    ...record,
    day: day().notNull(),
    // Момент записи по часам Финляндии, «14:32».
    time: text().notNull(),
    text: text().notNull(),
  },
  (t) => [index().on(t.day)],
);

/**
 * Дневник (#158): одна запись на день, номер записи — сам день `YYYY-MM-DD`.
 * mood (1–5) и photoId — на будущее (#159, #160), пока пустые.
 */
export const diary = ursa.table("diary", {
  ...record,
  day: day().notNull(),
  text: text().notNull().default(""),
  mood: smallint(),
  // ♡ — любимый день.
  fav: boolean().notNull().default(false),
  photoId: text().references(() => photos.id),
});

/** Настройки — одна строка с id = 'main'. */
export const settings = ursa.table("settings", {
  ...record,
  theme: text().$type<"A" | "B" | "C" | "D">().notNull().default("B"),
  // Группировка «Сегодня» и день, когда её выбрали (утром снова части дня).
  groupMode: jsonb().$type<{ m: string; day: string; at: string }>(),
  showRating: boolean().notNull().default(false),
  spheresSetup: boolean().notNull().default(false),
  lastExportAt: stamp(),
  schemaVersion: integer().notNull().default(1),
});

export type OutboxKind = "task_done" | "task_cancelled" | "milestone" | "note";

/** Ящик на отправку в хранилище (мостик, задача 13). */
export const outbox = ursa.table(
  "outbox",
  {
    ...record,
    kind: text().$type<OutboxKind>().notNull(),
    projectId: text().references(() => projects.id),
    // Номер дела, вехи или заметки.
    refId: text().notNull(),
    // Текст на момент отправки — чтобы мостик нашёл свою строку в логе.
    text: text().notNull(),
    day: day().notNull(),
    deliveredAt: stamp(),
  },
  (t) => [index().on(t.deliveredAt)],
);

/** Сессии входа (#185): в cookie — случайный токен, здесь — только его хеш. */
export const sessions = ursa.table(
  "sessions",
  {
    tokenHash: text().primaryKey(),
    createdAt: stamp().notNull().defaultNow(),
    expiresAt: stamp().notNull(),
    userAgent: text(),
  },
  (t) => [index().on(t.expiresAt)],
);

/** Больше не используется: вход агентов по ключам заменён на OAuth (#177). Таблицу не удаляем без «да» Марины. */
export const agentKeys = ursa.table("agent_keys", {
  id: text().primaryKey(),
  name: text().notNull(),
  tokenHash: text().notNull().unique(),
  createdAt: stamp().notNull().defaultNow(),
  lastUsedAt: stamp(),
});

/** Всё из файла «Скачать всё», чему нет своей таблицы (старые ящики notes, habitLogs) — чтобы перенос ничего не терял (#174). */
export const leftovers = ursa.table(
  "leftovers",
  {
    collection: text().notNull(),
    id: text().notNull(),
    data: jsonb().notNull(),
    importedAt: stamp().notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.collection, t.id] })],
);
