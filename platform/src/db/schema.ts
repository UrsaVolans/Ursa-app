// Ursa tables in schema ursa (P2). Source: docs/tech-spec.md and records persisted by prototype (prototype).
// Record IDs come from prototype strings (UUID or custom IDs), so text rather than uuid preserves existing IDs.
import {
  type AnyPgColumn,
  boolean,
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
import type { HabitDir, HabitKind, HabitPlan } from "~/lib/habits";
import type { GrownKind } from "~/lib/ideas";
import type { RepeatRule } from "~/lib/repeat";
import { stamp, ursa } from "./pg";

export { ursa };
export * from "./oauth-schema";

/** Shared metadata columns: persistent ID, creation/update timestamps, soft-delete marker. */
const record = {
  id: text().primaryKey(),
  createdAt: stamp().notNull().defaultNow(),
  updatedAt: stamp()
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
  deletedAt: stamp(),
};

/** Calendar day string formatted 2026-11-27 in Finland time (rollover at 04:00). */
const day = () => date({ mode: "string" });

/** Sort order per grouping mode on Today: day parts / spheres / projects / "Сейчас и Потом" (Now & Later). */
const orders = {
  order: doublePrecision(),
  orderS: doublePrecision(),
  orderP: doublePrecision(),
  orderN: doublePrecision(),
};

export type DayPart = "morning" | "day" | "evening" | "any";
export type ProjectStatus = "active" | "frozen" | "done" | "closed" | "cancelled";
export type TaskStatus = "open" | "done" | "cancelled";
export type ProjectLink = { url: string; title: string };

export const spheres = ursa.table("spheres", {
  ...record,
  title: text().notNull(),
  includes: text().notNull().default(""),
  vision: text().notNull().default(""),
  color: text().notNull(),
  icon: text().notNull(),
  order: doublePrecision(),
  archived: boolean().notNull().default(false),
});

export const projects = ursa.table(
  "projects",
  {
    ...record,
    title: text().notNull(),
    vision: text().notNull().default(""),
    icon: text(),
    // Compressed image (data URL) or external URL, matching prototype.
    cover: text(),
    year: integer(),
    // Multi-year membership and per-year Focus (study 165 A, #599); null falls back to [year] / starred.
    years: integer().array(),
    focusYears: integer().array(),
    deadline: day(),
    status: text().$type<ProjectStatus>().notNull().default("active"),
    nextTaskId: text().references((): AnyPgColumn => tasks.id, { onDelete: "set null" }),
    // The one stage chosen as current, or none (#658). A finished or deleted stage does not count.
    currentStageId: text().references((): AnyPgColumn => milestones.id, { onDelete: "set null" }),
    // The one note shown on the Project tab, or none (#658). A deleted note does not count.
    pinnedNoteId: text().references((): AnyPgColumn => projectNotes.id, { onDelete: "set null" }),
    links: jsonb().$type<ProjectLink[]>().notNull().default([]),
    obsidianNote: text().notNull().default(""),
    order: doublePrecision(),
    starred: boolean().notNull().default(false),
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
    // First sphere is primary (its icon appears on the card).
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
    // Clock time HH:MM inside the day of `date` (#665); always lies in `dayPart` (src/lib/task-time.ts).
    time: text(),
    ...orders,
    status: text().$type<TaskStatus>().notNull().default("open"),
    doneAt: stamp(),
    // Rating 0–100 on completed tasks only (task 12).
    rating: smallint(),
    // Autoshift tracking: first planned date and number of times shifted forward.
    firstPlannedDate: day(),
    carriedCount: integer().notNull().default(0),
    // "Сейчас" (Now) day: active in Now while equal to task date.
    nowDay: day(),
    // Recurrence (#84): rule JSON; occurrences expand dynamically from `date` without storing copies.
    repeat: jsonb().$type<RepeatRule>(),
    // Completed occurrences and moved/skipped occurrences (hidden on their scheduled day).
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

/** One running stretch of a timer: start and end timestamps in ms. */
export type TimeSegment = [startMs: number, endMs: number];

/** Task time entries: one row per task and day. Prototype stored monthly aggregates in timeLogs. */
export const timeEntries = ursa.table(
  "time_entries",
  {
    taskId: text()
      .notNull()
      .references(() => tasks.id),
    day: day().notNull(),
    minutes: integer().notNull(),
    // Running stretches recorded by the timer, [startMs, endMs] (#618): parallel tasks count once in the day total.
    segments: jsonb().$type<TimeSegment[]>(),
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
  // Daily target: count or minutes; 1 for yes/no. "build" is "At least", "quit" is "At most" (count, time).
  goal: doublePrecision().notNull().default(1),
  unit: text().notNull().default(""),
  // Step recorded by earlier versions; kept, but the application always steps by 1.
  step: doublePrecision(),
  // 0 = Mon … 6 = Sun
  weekdays: smallint().array().notNull().default([0, 1, 2, 3, 4, 5, 6]),
  // Earlier plans with their last day, oldest first: a changed goal or days count from today on (#657).
  pastPlans: jsonb().$type<HabitPlan[]>(),
  dayPart: text().$type<DayPart>().notNull().default("any"),
  color: text().notNull(),
  icon: text(),
  projectId: text().references(() => projects.id),
  archived: boolean().notNull().default(false),
  // Counts toward the balance of its spheres unless false; false is kept from earlier versions (#657).
  inBalance: boolean(),
  ...orders,
  nowDay: day(),
  // Visible from startDate through endDate inclusive.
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

/** Habit mark: one per habit and day; ID follows `<habitId>_<day>` matching prototype. */
export const habitMarks = ursa.table(
  "habit_marks",
  {
    ...record,
    habitId: text()
      .notNull()
      .references(() => habits.id),
    day: day().notNull(),
    value: doublePrecision().notNull().default(0),
    // The limit of the day ("At most") is exceeded.
    slip: boolean().notNull().default(false),
  },
  (t) => [uniqueIndex().on(t.habitId, t.day), index().on(t.day)],
);

/** Photos stored separately from notes so the notes feed stays lightweight (#199). */
export const photos = ursa.table("photos", {
  ...record,
  // Compressed image (data URL), matching prototype.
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
    // Multiple photos per project note (studies 158 B, 159, #601); null falls back to [photoId].
    photoIds: text().array(),
  },
  (t) => [index().on(t.projectId, t.date)],
);

/** Day notes (#48): brief timestamped notes during the day, separate from diary entries (#158). */
export const dayLogs = ursa.table(
  "day_logs",
  {
    ...record,
    day: day().notNull(),
    // Timestamp in Finland wall clock time, e.g. "14:32".
    time: text().notNull(),
    text: text().notNull(),
  },
  (t) => [index().on(t.day)],
);

/** Ideas (#625): sparks that wait in the Idea catcher. They are not tasks and never stand on Today. */
export const ideas = ursa.table("ideas", {
  ...record,
  // The day it was caught
  day: day().notNull(),
  text: text().notNull(),
  // What it became and the id of that record; null while it waits
  grownKind: text().$type<GrownKind>(),
  grownId: text(),
  // The last day it was kept in "Remember this?"
  keptDay: day(),
});

/**
 * Diary (#158): one entry per day; record ID equals the `YYYY-MM-DD` day string.
 * mood (1–5) and photoId are reserved for upcoming features (#159, #160).
 */
export const diary = ursa.table("diary", {
  ...record,
  day: day().notNull(),
  text: text().notNull().default(""),
  mood: smallint(),
  // Day state (#537): calm mood word and 1–10 energy level on Today.
  moodLabel: text(),
  energy: smallint(),
  // ♡ — favorite day.
  fav: boolean().notNull().default(false),
  photoId: text().references(() => photos.id),
});

/** Sphere feeling ratings (0–10, #155): at most one rating per sphere per day (`id = <sphere>_<day>`). */
export const sphereRatings = ursa.table(
  "sphere_ratings",
  {
    ...record,
    sphereId: text()
      .notNull()
      .references(() => spheres.id),
    day: day().notNull(),
    value: smallint().notNull(),
  },
  (t) => [uniqueIndex().on(t.sphereId, t.day), index().on(t.day)],
);

/** Short personal note for a sphere over a week/month period (#545). */
export const spherePeriodNotes = ursa.table(
  "sphere_period_notes",
  {
    ...record,
    sphereId: text()
      .notNull()
      .references(() => spheres.id),
    periodKey: text().notNull(),
    text: text().notNull().default(""),
  },
  (t) => [uniqueIndex().on(t.sphereId, t.periodKey)],
);

/** App settings — single row with id = 'main'. */
export const settings = ursa.table("settings", {
  ...record,
  theme: text().$type<"A" | "B" | "C" | "D">().notNull().default("B"),
  // Today grouping mode and the day it was chosen (resets to day parts next morning).
  groupMode: jsonb().$type<{ m: string; day: string; at: string }>(),
  showRating: boolean().notNull().default(false),
  spheresSetup: boolean().notNull().default(false),
  lastExportAt: stamp(),
  schemaVersion: integer().notNull().default(1),
});

export type OutboxKind = "task_done" | "task_cancelled" | "milestone" | "note";

/** Outbox queue for vault synchronization (bridge, task 13). */
export const outbox = ursa.table(
  "outbox",
  {
    ...record,
    kind: text().$type<OutboxKind>().notNull(),
    projectId: text().references(() => projects.id),
    // ID of the task, milestone, or note.
    refId: text().notNull(),
    // Snapshot of text at send time so the vault bridge can locate its log line.
    text: text().notNull(),
    day: day().notNull(),
    deliveredAt: stamp(),
  },
  (t) => [index().on(t.deliveredAt)],
);

/** Login sessions (#185): random token lives in cookie; DB stores only its hash. */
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

/** Deprecated: API-key agent auth was replaced by OAuth (#177). Do not delete the table without the owner's approval. */
export const agentKeys = ursa.table("agent_keys", {
  id: text().primaryKey(),
  name: text().notNull(),
  tokenHash: text().notNull().unique(),
  createdAt: stamp().notNull().defaultNow(),
  lastUsedAt: stamp(),
});

/** Legacy snapshot collections without dedicated tables (notes, habitLogs) preserved lossless during import (#174). */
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
