// Collections read and written by screens through the data layer.
// Each pairs a P2 Drizzle table with a Zod schema for incoming client records.
// New screens register their collection here (one table + field validation).
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import {
  diary,
  habits,
  habitMarks,
  projects,
  settings,
  spheres,
  sphereRatings,
  spherePeriodNotes,
  tasks,
  milestones,
  projectNotes,
  dayLogs,
  ideas,
  type ProjectLink,
  type ProjectStatus,
} from "~/db/schema";
import { isDay } from "~/lib/dates";
import { MOOD_WORDS } from "~/lib/day-state";
import { GROWN_KINDS } from "~/lib/ideas";
import { REPEAT_MAX_COUNT, REPEAT_MAX_EVERY } from "~/lib/repeat";
import { CLOCK_TIME, keptTime } from "~/lib/task-time";

// Record ID format — matches okId in prototype.
export const recordId = z
  .string()
  .regex(/^[A-Za-z0-9_.~:@+-]{1,120}$/)
  .refine((id) => id !== "." && id !== "..");

// Managed exclusively by the server: createdAt, updatedAt, deletedAt.
const SERVER_FIELDS = { createdAt: true, updatedAt: true, deletedAt: true } as const;

// Upper bound against accidentally huge payloads; actual field limits live in UI screens.
const text = z.string().max(10_000);
const dayStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .optional();
const projectLink = z.object({ url: z.string().max(2048), title: z.string().max(120) }).strict();

const sphereRecord = createInsertSchema(spheres, {
  id: recordId,
  title: z.string().trim().min(1).max(200),
  // Fields with DB defaults may be omitted by clients.
  includes: text.optional(),
  vision: text.optional(),
  color: z.string().max(50),
  icon: z.string().max(100),
  order: z.number().finite().nullable().optional(),
  archived: z.boolean().optional(),
})
  .omit(SERVER_FIELDS)
  .strict();

const settingsRecord = createInsertSchema(settings, {
  id: recordId,
  // Wave 1 themes are "frosted" and "atlas" (src/lib/skin.ts); legacy A–D rows and snapshots stay accepted
  theme: z.enum(["A", "B", "C", "D", "frosted", "atlas"]).optional(),
  groupMode: z.object({ m: z.string(), day: z.string(), at: z.string() }).nullable().optional(),
  showRating: z.boolean().optional(),
  spheresSetup: z.boolean().optional(),
  lastExportAt: z.coerce.date().nullable().optional(),
  schemaVersion: z.number().int().optional(),
})
  .omit(SERVER_FIELDS)
  .strict();

const dayList = z
  .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
  .max(5000)
  .optional();

// Task recurrence rule (#84): src/lib/repeat.ts; also validated on snapshot upload (snapshot.ts).
export const repeatRule = z
  .object({
    unit: z.enum(["day", "week", "month", "year"]),
    every: z.number().int().min(1).max(REPEAT_MAX_EVERY),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7).nullable().optional(),
    monthDay: z.number().int().min(1).max(31).nullable().optional(),
    until: dayStr,
    count: z.number().int().min(1).max(REPEAT_MAX_COUNT).nullable().optional(),
  })
  .strict();

const taskRecord = createInsertSchema(tasks, {
  id: recordId,
  title: z.string().trim().min(1).max(200),
  note: text.optional(),
  projectId: recordId.nullable().optional(),
  date: dayStr,
  dayPart: z.enum(["morning", "day", "evening", "any"]).optional(),
  time: z.string().regex(CLOCK_TIME).nullable().optional(),
  order: z.number().finite().nullable().optional(),
  orderS: z.number().finite().nullable().optional(),
  orderP: z.number().finite().nullable().optional(),
  orderN: z.number().finite().nullable().optional(),
  status: z.enum(["open", "done", "cancelled"]).optional(),
  doneAt: z.coerce.date().nullable().optional(),
  rating: z.number().int().min(0).max(100).nullable().optional(),
  firstPlannedDate: dayStr,
  carriedCount: z.number().int().optional(),
  nowDay: dayStr,
  repeat: repeatRule.nullable().optional(),
  repeatDone: dayList,
  repeatSkip: dayList,
})
  .omit(SERVER_FIELDS)
  .strict()
  // A time without a date or outside its part of the day is dropped, whoever writes it (#665).
  .transform((r): typeof r => ({ ...r, time: keptTime(r.date, r.dayPart ?? "any", r.time) }));

// Cover — compressed mobile data URL (up to ~160 KB in prototype) or covers/… path.
const COVER_MAX = 200_000;

const projectRecord = createInsertSchema(projects, {
  id: recordId,
  title: z.string().trim().min(1).max(80),
  vision: text.optional(),
  icon: z.string().max(100).nullable().optional(),
  cover: z.string().max(COVER_MAX).nullable().optional(),
  year: z.number().int().nullable().optional(),
  years: z.array(z.number().int().min(1).max(9999)).nullable().optional(),
  focusYears: z.array(z.number().int().min(1).max(9999)).nullable().optional(),
  deadline: dayStr,
  status: z.enum(["active", "frozen", "done", "closed", "cancelled"]).optional(),
  nextTaskId: recordId.nullable().optional(),
  currentStageId: recordId.nullable().optional(),
  pinnedNoteId: recordId.nullable().optional(),
  links: z.array(projectLink).optional(),
  obsidianNote: z.string().max(2048).optional(),
  order: z.number().finite().nullable().optional(),
  starred: z.boolean().optional(),
  closedAt: z.coerce.date().nullable().optional(),
})
  .omit(SERVER_FIELDS)
  // Spheres live in project_spheres in Postgres; clients use sphereIds matching prototype.
  .extend({ sphereIds: z.array(recordId).optional() })
  .strict();

const milestoneRecord = createInsertSchema(milestones, {
  id: recordId,
  projectId: recordId,
  title: z.string().trim().min(1).max(200),
  order: z.number().finite().nullable().optional(),
  achieved: dayStr,
})
  .omit(SERVER_FIELDS)
  .strict();

const projectNoteRecord = createInsertSchema(projectNotes, {
  id: recordId,
  projectId: recordId,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  text: z.string().trim().min(1).max(10_000),
  photoId: recordId.nullable().optional(),
  photoIds: z.array(recordId).max(10).nullable().optional(),
})
  .omit(SERVER_FIELDS)
  .strict();

// Day note (#48): day and wall-clock time ("14:32") come from client; text is brief.
const dayLogRecord = createInsertSchema(dayLogs, {
  id: recordId,
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(CLOCK_TIME),
  text: z.string().trim().min(1).max(10_000),
})
  .omit(SERVER_FIELDS)
  .strict();

// Idea (#625): the day it was caught comes from the client, as in a day note.
const ideaRecord = createInsertSchema(ideas, {
  id: recordId,
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  text: z.string().trim().min(1).max(10_000),
  grownKind: z.enum(GROWN_KINDS).nullable().optional(),
  grownId: recordId.nullable().optional(),
  keptDay: dayStr,
})
  .omit(SERVER_FIELDS)
  .strict();

const weekdays = z.array(z.number().int().min(0).max(6)).min(1).max(7).optional();
/** Earlier plans of a habit (#657): what it asked for up to a day. */
export const habitPlans = z
  .array(
    z
      .object({
        until: z.string().refine(isDay),
        kind: z.enum(["yesno", "count", "time"]),
        dir: z.enum(["build", "quit"]),
        goal: z.number().finite().positive(),
        unit: z.string().max(20),
        weekdays: weekdays.unwrap(),
      })
      .strict(),
  )
  .max(1000);

const habitRecord = createInsertSchema(habits, {
  id: recordId,
  title: z.string().trim().min(1).max(80),
  kind: z.enum(["yesno", "count", "time"]),
  dir: z.enum(["build", "quit"]).optional(),
  goal: z.number().finite().positive().optional(),
  unit: z.string().max(20).optional(),
  step: z.number().finite().nullable().optional(),
  weekdays,
  pastPlans: habitPlans.nullable().optional(),
  dayPart: z.enum(["morning", "day", "evening", "any"]).optional(),
  color: z.string().max(50),
  icon: z.string().max(50).nullable().optional(),
  projectId: recordId.nullable().optional(),
  archived: z.boolean().optional(),
  inBalance: z.boolean().nullable().optional(),
  order: z.number().finite().nullable().optional(),
  orderS: z.number().finite().nullable().optional(),
  orderP: z.number().finite().nullable().optional(),
  orderN: z.number().finite().nullable().optional(),
  nowDay: dayStr,
  startDate: dayStr,
  endDate: dayStr,
})
  .omit(SERVER_FIELDS)
  .extend({ sphereIds: z.array(recordId).optional() })
  .strict();

const habitMarkRecord = createInsertSchema(habitMarks, {
  id: recordId,
  habitId: recordId,
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  value: z.number().finite().min(0).optional(),
  slip: z.boolean().optional(),
})
  .omit(SERVER_FIELDS)
  .strict();

// Diary (#158): record ID is the day itself, so a second entry on the same day updates the first.
const diaryDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const diaryRecord = createInsertSchema(diary, {
  id: diaryDay,
  day: diaryDay,
  text: text.optional(),
  mood: z.number().int().min(1).max(5).nullable().optional(),
  moodLabel: z.enum(MOOD_WORDS).nullable().optional(),
  energy: z.number().int().min(1).max(10).nullable().optional(),
  fav: z.boolean().optional(),
  photoId: recordId.nullable().optional(),
})
  .omit(SERVER_FIELDS)
  .strict()
  .refine((r) => r.id === r.day, { message: "номер записи дневника — её день", path: ["id"] });

const sphereRatingRecord = createInsertSchema(sphereRatings, {
  id: recordId,
  sphereId: recordId,
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  value: z.number().int().min(0).max(10),
})
  .omit(SERVER_FIELDS)
  .strict();

const spherePeriodNoteRecord = createInsertSchema(spherePeriodNotes, {
  id: recordId,
  sphereId: recordId,
  periodKey: z.string().trim().min(1).max(40),
  text: text.optional(),
})
  .omit(SERVER_FIELDS)
  .strict();

export const collections = {
  spheres: { table: spheres, record: sphereRecord },
  sphereRatings: { table: sphereRatings, record: sphereRatingRecord },
  spherePeriodNotes: { table: spherePeriodNotes, record: spherePeriodNoteRecord },
  settings: { table: settings, record: settingsRecord },
  tasks: { table: tasks, record: taskRecord },
  projects: { table: projects, record: projectRecord },
  milestones: { table: milestones, record: milestoneRecord },
  projectNotes: { table: projectNotes, record: projectNoteRecord },
  dayLogs: { table: dayLogs, record: dayLogRecord },
  ideas: { table: ideas, record: ideaRecord },
  habits: { table: habits, record: habitRecord },
  habitMarks: { table: habitMarks, record: habitMarkRecord },
  diary: { table: diary, record: diaryRecord },
};

export type CollName = keyof typeof collections;
export const COLL_NAMES = Object.keys(collections) as [CollName, ...CollName[]];

type TableRow<C extends CollName> = (typeof collections)[C]["table"]["$inferSelect"];

/** Project with spheres (matching prototype sphereIds); spheres persist in project_spheres. */
export type ProjectRow = TableRow<"projects"> & { sphereIds: string[] };
/** Habit with spheres; sphereIds persist in habit_spheres. */
export type HabitRow = TableRow<"habits"> & { sphereIds: string[] };

/** Record returned by the server (includes createdAt / updatedAt / deletedAt). */
export type Row<C extends CollName> = C extends "projects"
  ? ProjectRow
  : C extends "habits"
    ? HabitRow
    : TableRow<C>;
/** Record sent by the client: omits server-managed timestamps. */
export type Draft<C extends CollName> = z.infer<(typeof collections)[C]["record"]>;

export type { ProjectLink, ProjectStatus };
