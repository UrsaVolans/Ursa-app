// «Скачать всё» / «Загрузить из файла» / «Стереть всё» (П5.13, #201).
// Файл — как snapshot() в прототипе. Время по делам в файле помесячное (timeLogs),
// в базе — строка на дело в день. «Стереть» не трогает настройки и сессии.
// Бэкапы по расписанию — не здесь (П6): в сводке они «ещё не было».
import { count, eq, isNull } from "drizzle-orm";
import { appDb } from "~/db/client";
import * as t from "~/db/schema";
import { repeatRule } from "~/data/collections";
import { isDay } from "~/lib/dates";
import { cleanRule, type RepeatRule } from "~/lib/repeat";
import {
  COLLS,
  type Coll,
  type CurrentIndex,
  type ImportPlan,
  type PlanItem,
  type ProtoRec,
  type SnapshotFile,
  type TimeEntryLike,
  entriesFromTimeLog,
  okId,
  planImport,
  readDump,
  timeLogsFromEntries,
} from "~/lib/snapshot";

type Db = ReturnType<typeof appDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Exec = Db | Tx;

const PARTS = ["morning", "day", "evening", "any"] as const;
type Part = (typeof PARTS)[number];
const HABIT_KINDS = ["yesno", "time", "count", "amount"] as const;
type HabitKind = (typeof HABIT_KINDS)[number];
const HABIT_DIRS = ["build", "quit"] as const;
type HabitDir = (typeof HABIT_DIRS)[number];
const OUTBOX_KINDS = ["task_done", "task_cancelled", "milestone", "note"] as const;
type OutboxKind = (typeof OUTBOX_KINDS)[number];
const PROJECT_STATUSES = ["active", "frozen", "done", "closed", "cancelled"] as const;
type ProjectStatus = (typeof PROJECT_STATUSES)[number];
const TASK_STATUSES = ["open", "done", "cancelled"] as const;
type TaskStatus = (typeof TASK_STATUSES)[number];

export type DataSummary = { records: number; lastExportAt: string | null };

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

function stamp(v: unknown): Date | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function times(rec: ProtoRec, now: Date) {
  const createdAt = stamp(rec.createdAt) ?? stamp(rec.updatedAt) ?? now;
  const updatedAt = stamp(rec.updatedAt) ?? createdAt;
  const deletedAt = rec.deletedAt ? stamp(rec.deletedAt) : null;
  return { createdAt, updatedAt, deletedAt };
}

function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  return null;
}

/** Самооценка сферы: целое 1–10, иначе пусто (база не примет другое). */
function ratingOf(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 10 ? v : null;
}

const SMALLINT_MIN = -32768;
const SMALLINT_MAX = 32767;
const INT_MAX = 2147483647;

/** Целое в границах колонки базы; вне границ — null (#326: такое значение база не примет). */
function intIn(v: unknown, min: number, max: number): number | null {
  const n = num(v);
  if (n == null) return null;
  const r = Math.round(n);
  return r >= min && r <= max ? r : null;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function dayOrNull(v: unknown): string | null {
  return isDay(v) ? v : null;
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function sphereIdsOf(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const id of v) if (okId(id) && !out.includes(id)) out.push(id);
  return out;
}

function linksOf(v: unknown): { url: string; title: string }[] {
  if (!Array.isArray(v)) return [];
  const out: { url: string; title: string }[] = [];
  for (const item of v) {
    if (!item || typeof item !== "object") continue;
    const url = str((item as { url?: unknown }).url);
    if (url == null) continue;
    out.push({ url, title: str((item as { title?: unknown }).title) ?? "" });
  }
  return out;
}

function weekdaysOf(v: unknown): number[] {
  if (!Array.isArray(v)) return [0, 1, 2, 3, 4, 5, 6];
  const out = v.filter((n): n is number => typeof n === "number" && n >= 0 && n <= 6);
  return out.length ? out : [0, 1, 2, 3, 4, 5, 6];
}

/** Правило повтора (#84); неверное — без повтора. */
function repeatOf(v: unknown): RepeatRule | null {
  const parsed = repeatRule.safeParse(v);
  return parsed.success ? cleanRule(parsed.data) : null;
}

/** Список дней (разы повтора): только настоящие даты, без повторов, по порядку. */
function daysOf(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter(isDay))].sort();
}

function base(row: { id: string; createdAt: Date; updatedAt: Date; deletedAt: Date | null }) {
  return {
    id: row.id,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    deletedAt: iso(row.deletedAt),
  };
}

function byParent(
  rows: { position: number; sphereId: string; parent: string }[],
): Map<string, string[]> {
  const grouped = new Map<string, { position: number; sphereId: string }[]>();
  for (const r of rows) {
    const list = grouped.get(r.parent) ?? [];
    list.push(r);
    grouped.set(r.parent, list);
  }
  const out = new Map<string, string[]>();
  for (const [parent, list] of grouped) {
    list.sort((a, b) => a.position - b.position);
    out.set(
      parent,
      list.map((r) => r.sphereId),
    );
  }
  return out;
}

export async function loadSnapshot(db: Exec, exportedAt = new Date()): Promise<SnapshotFile> {
  const [
    sphereRows,
    projectRows,
    psRows,
    milestoneRows,
    taskRows,
    tsRows,
    timeRows,
    habitRows,
    hsRows,
    markRows,
    noteRows,
    photoRows,
    outboxRows,
    dayLogRows,
    leftoverRows,
    settingsRows,
    diaryRows,
  ] = await Promise.all([
    db.select().from(t.spheres),
    db.select().from(t.projects),
    db.select().from(t.projectSpheres),
    db.select().from(t.milestones),
    db.select().from(t.tasks),
    db.select().from(t.taskSpheres),
    db.select().from(t.timeEntries),
    db.select().from(t.habits),
    db.select().from(t.habitSpheres),
    db.select().from(t.habitMarks),
    db.select().from(t.projectNotes),
    db.select().from(t.photos),
    db.select().from(t.outbox),
    db.select().from(t.dayLogs),
    db.select().from(t.leftovers),
    db.select().from(t.settings),
    db.select().from(t.diary),
  ]);

  const projectSpheres = byParent(
    psRows.map((r) => ({ parent: r.projectId, sphereId: r.sphereId, position: r.position })),
  );
  const taskSpheres = byParent(
    tsRows.map((r) => ({ parent: r.taskId, sphereId: r.sphereId, position: r.position })),
  );
  const habitSpheres = byParent(
    hsRows.map((r) => ({ parent: r.habitId, sphereId: r.sphereId, position: r.position })),
  );

  const timeLike: TimeEntryLike[] = timeRows.map((r) => ({
    taskId: r.taskId,
    day: r.day,
    minutes: r.minutes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    deletedAt: iso(r.deletedAt),
  }));

  const leftovers = (coll: string) =>
    leftoverRows
      .filter((r) => r.collection === coll)
      .map((r) => {
        const data = r.data;
        const rec =
          data && typeof data === "object" && !Array.isArray(data) ? { ...data } : { id: r.id };
        return { ...rec, id: r.id } as ProtoRec;
      });

  const settingsRow = settingsRows.find((r) => r.id === "main") ?? null;

  return {
    app: "Ursa App",
    schemaVersion: 1,
    exportedAt: exportedAt.toISOString(),
    settings: settingsRow
      ? {
          ...base(settingsRow),
          theme: settingsRow.theme,
          groupMode: settingsRow.groupMode,
          showRating: settingsRow.showRating,
          spheresSetup: settingsRow.spheresSetup,
          lastExportAt: iso(settingsRow.lastExportAt),
          schemaVersion: settingsRow.schemaVersion,
        }
      : null,
    data: {
      spheres: sphereRows.map((r) => ({
        ...base(r),
        title: r.title,
        includes: r.includes,
        vision: r.vision,
        color: r.color,
        icon: r.icon,
        order: r.order,
        archived: r.archived,
        rating: r.rating,
        ratedAt: iso(r.ratedAt),
      })),
      projects: projectRows.map((r) => ({
        ...base(r),
        title: r.title,
        vision: r.vision,
        icon: r.icon,
        cover: r.cover,
        year: r.year,
        deadline: r.deadline,
        status: r.status,
        nextTaskId: r.nextTaskId,
        links: r.links,
        obsidianNote: r.obsidianNote,
        order: r.order,
        closedAt: iso(r.closedAt),
        sphereIds: projectSpheres.get(r.id) ?? [],
      })),
      milestones: milestoneRows.map((r) => ({
        ...base(r),
        projectId: r.projectId,
        title: r.title,
        order: r.order,
        achieved: r.achieved,
      })),
      tasks: taskRows.map((r) => ({
        ...base(r),
        title: r.title,
        note: r.note,
        projectId: r.projectId,
        date: r.date,
        dayPart: r.dayPart,
        order: r.order,
        orderS: r.orderS,
        orderP: r.orderP,
        orderN: r.orderN,
        status: r.status,
        doneAt: iso(r.doneAt),
        rating: r.rating,
        firstPlannedDate: r.firstPlannedDate,
        carriedCount: r.carriedCount,
        nowDay: r.nowDay,
        repeat: r.repeat,
        repeatDone: r.repeatDone,
        repeatSkip: r.repeatSkip,
        sphereIds: taskSpheres.get(r.id) ?? [],
      })),
      notes: leftovers("notes"),
      projectNotes: noteRows.map((r) => ({
        ...base(r),
        projectId: r.projectId,
        date: r.date,
        text: r.text,
        photoId: r.photoId,
      })),
      photos: photoRows.map((r) => ({ ...base(r), data: r.data })),
      habits: habitRows.map((r) => ({
        ...base(r),
        title: r.title,
        kind: r.kind,
        dir: r.dir,
        goal: r.goal,
        unit: r.unit,
        step: r.step,
        weekdays: r.weekdays,
        dayPart: r.dayPart,
        color: r.color,
        projectId: r.projectId,
        archived: r.archived,
        inBalance: r.inBalance,
        order: r.order,
        orderS: r.orderS,
        orderP: r.orderP,
        orderN: r.orderN,
        nowDay: r.nowDay,
        startDate: r.startDate,
        endDate: r.endDate,
        sphereIds: habitSpheres.get(r.id) ?? [],
      })),
      habitLogs: leftovers("habitLogs"),
      habitMarks: markRows.map((r) => ({
        ...base(r),
        habitId: r.habitId,
        day: r.day,
        value: r.value,
        slip: r.slip,
      })),
      timeLogs: timeLogsFromEntries(timeLike),
      outbox: outboxRows.map((r) => ({
        ...base(r),
        kind: r.kind,
        projectId: r.projectId,
        refId: r.refId,
        text: r.text,
        day: r.day,
        deliveredAt: iso(r.deliveredAt),
      })),
      dayLogs: dayLogRows.map((r) => ({ ...base(r), day: r.day, time: r.time, text: r.text })),
      // Дневник (#158): одна запись на день, номер — сам день.
      diary: diaryRows.map((r) => ({
        ...base(r),
        day: r.day,
        text: r.text,
        mood: r.mood,
        fav: r.fav,
        photoId: r.photoId,
      })),
    },
  };
}

export async function summarize(db: Exec): Promise<DataSummary> {
  const n = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const [
    spheres,
    projects,
    milestones,
    tasks,
    habits,
    marks,
    notes,
    photos,
    outbox,
    dayLogs,
    diaryCount,
    timeRows,
    leftoverRows,
    settingsRows,
  ] = await Promise.all([
    n(db.select({ n: count() }).from(t.spheres).where(isNull(t.spheres.deletedAt))),
    n(db.select({ n: count() }).from(t.projects).where(isNull(t.projects.deletedAt))),
    n(db.select({ n: count() }).from(t.milestones).where(isNull(t.milestones.deletedAt))),
    n(db.select({ n: count() }).from(t.tasks).where(isNull(t.tasks.deletedAt))),
    n(db.select({ n: count() }).from(t.habits).where(isNull(t.habits.deletedAt))),
    n(db.select({ n: count() }).from(t.habitMarks).where(isNull(t.habitMarks.deletedAt))),
    n(db.select({ n: count() }).from(t.projectNotes).where(isNull(t.projectNotes.deletedAt))),
    n(db.select({ n: count() }).from(t.photos).where(isNull(t.photos.deletedAt))),
    n(db.select({ n: count() }).from(t.outbox).where(isNull(t.outbox.deletedAt))),
    n(db.select({ n: count() }).from(t.dayLogs).where(isNull(t.dayLogs.deletedAt))),
    n(db.select({ n: count() }).from(t.diary).where(isNull(t.diary.deletedAt))),
    db.select({ day: t.timeEntries.day, deletedAt: t.timeEntries.deletedAt }).from(t.timeEntries),
    db.select({ data: t.leftovers.data }).from(t.leftovers),
    db
      .select({ lastExportAt: t.settings.lastExportAt })
      .from(t.settings)
      .where(eq(t.settings.id, "main")),
  ]);
  const months = new Set<string>();
  for (const row of timeRows) if (!row.deletedAt) months.add(row.day.slice(0, 7));
  let leftoverLive = 0;
  for (const row of leftoverRows) {
    const data = row.data;
    const deleted =
      data && typeof data === "object" && !Array.isArray(data)
        ? (data as { deletedAt?: unknown }).deletedAt
        : null;
    if (!deleted) leftoverLive++;
  }
  return {
    records:
      spheres +
      projects +
      milestones +
      tasks +
      habits +
      marks +
      notes +
      photos +
      outbox +
      dayLogs +
      diaryCount +
      months.size +
      leftoverLive,
    lastExportAt: iso(settingsRows[0]?.lastExportAt ?? null),
  };
}

/** Стереть записи. Настройки и сессии остаются — как «Стереть всё» в прототипе. */
export async function wipeData(tx: Tx) {
  await tx.delete(t.timeEntries);
  await tx.delete(t.habitMarks);
  await tx.delete(t.habitSpheres);
  await tx.delete(t.habits);
  await tx.delete(t.taskSpheres);
  await tx.update(t.projects).set({ nextTaskId: null });
  await tx.delete(t.tasks);
  await tx.delete(t.projectNotes);
  await tx.delete(t.diary);
  await tx.delete(t.photos);
  await tx.delete(t.milestones);
  await tx.delete(t.outbox);
  await tx.delete(t.dayLogs);
  await tx.delete(t.projectSpheres);
  await tx.delete(t.projects);
  await tx.delete(t.spheres);
  await tx.delete(t.leftovers);
}

type Have = {
  spheres: Set<string>;
  projects: Set<string>;
  tasks: Set<string>;
  habits: Set<string>;
  photos: Set<string>;
};

async function haveNow(db: Exec): Promise<Have> {
  const [sphereRows, projectRows, taskRows, habitRows, photoRows] = await Promise.all([
    db.select({ id: t.spheres.id }).from(t.spheres),
    db.select({ id: t.projects.id }).from(t.projects),
    db.select({ id: t.tasks.id }).from(t.tasks),
    db.select({ id: t.habits.id }).from(t.habits),
    db.select({ id: t.photos.id }).from(t.photos),
  ]);
  return {
    spheres: new Set(sphereRows.map((r) => r.id)),
    projects: new Set(projectRows.map((r) => r.id)),
    tasks: new Set(taskRows.map((r) => r.id)),
    habits: new Set(habitRows.map((r) => r.id)),
    photos: new Set(photoRows.map((r) => r.id)),
  };
}

function ref(id: unknown, have: Set<string>): string | null {
  return okId(id) && have.has(id) ? id : null;
}

async function putLinks(
  tx: Tx,
  parentId: string,
  ids: string[],
  have: Set<string>,
  parentKey: "projectId" | "taskId" | "habitId",
) {
  const table =
    parentKey === "projectId"
      ? t.projectSpheres
      : parentKey === "taskId"
        ? t.taskSpheres
        : t.habitSpheres;
  const col =
    parentKey === "projectId"
      ? t.projectSpheres.projectId
      : parentKey === "taskId"
        ? t.taskSpheres.taskId
        : t.habitSpheres.habitId;
  await tx.delete(table).where(eq(col, parentId));
  const rows = ids
    .filter((id) => have.has(id))
    .map((sphereId, position) => ({ [parentKey]: parentId, sphereId, position }));
  if (rows.length) await tx.insert(table).values(rows as never);
}

/** Слить план в базу. Битая запись пропускается, остальные остаются. */
export async function applyPlan(tx: Tx, items: PlanItem[], now = new Date()): Promise<number> {
  const have = await haveNow(tx);
  const by = (coll: Coll) => items.filter((i) => i.coll === coll);
  let done = 0;
  // Каждая запись — в своей точке сохранения (savepoint): то, что отвергла база (#326),
  // откатывается одно, а остальная загрузка продолжается.
  const keep = async (write: (sp: Tx) => Promise<unknown>): Promise<boolean> => {
    try {
      await tx.transaction(async (sp) => {
        await write(sp);
      });
      return true;
    } catch (e) {
      console.warn("Загрузка из файла: запись пропущена", e instanceof Error ? e.message : e);
      return false;
    }
  };

  for (const { record } of by("notes")) {
    const ok = await keep((sp) =>
      sp
        .insert(t.leftovers)
        .values({ collection: "notes", id: record.id, data: record })
        .onConflictDoUpdate({
          target: [t.leftovers.collection, t.leftovers.id],
          set: { data: record },
        }),
    );
    if (ok) done++;
  }
  for (const { record } of by("habitLogs")) {
    const ok = await keep((sp) =>
      sp
        .insert(t.leftovers)
        .values({ collection: "habitLogs", id: record.id, data: record })
        .onConflictDoUpdate({
          target: [t.leftovers.collection, t.leftovers.id],
          set: { data: record },
        }),
    );
    if (ok) done++;
  }

  for (const { record } of by("spheres")) {
    const title = str(record.title);
    const color = str(record.color);
    const icon = str(record.icon);
    if (title == null || color == null || icon == null) continue;
    const row = {
      id: record.id,
      title,
      includes: str(record.includes) ?? "",
      vision: str(record.vision) ?? "",
      color,
      icon,
      order: num(record.order),
      archived: bool(record.archived, false),
      rating: ratingOf(record.rating),
      ratedAt: stamp(record.ratedAt),
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.spheres).values(row).onConflictDoUpdate({ target: t.spheres.id, set });
    });
    if (!ok) continue;
    have.spheres.add(record.id);
    done++;
  }

  for (const { record } of by("photos")) {
    const data = str(record.data);
    if (data == null) continue;
    const row = { id: record.id, data, ...times(record, now) };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.photos).values(row).onConflictDoUpdate({ target: t.photos.id, set });
    });
    if (!ok) continue;
    have.photos.add(record.id);
    done++;
  }

  // Дневник (#158): номер записи — сам день; запись, у которой они расходятся, пропускаем.
  for (const { record } of by("diary")) {
    const day = dayOrNull(record.day);
    if (!day || record.id !== day) continue;
    const mood = num(record.mood);
    const row = {
      id: day,
      day,
      text: str(record.text) ?? "",
      mood: mood != null && Number.isInteger(mood) && mood >= 1 && mood <= 5 ? mood : null,
      fav: bool(record.fav, false),
      photoId: ref(record.photoId, have.photos),
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.diary).values(row).onConflictDoUpdate({ target: t.diary.id, set });
    });
    if (!ok) continue;
    done++;
  }

  const nextTasks: { id: string; nextTaskId: string; updatedAt: Date }[] = [];
  for (const { record } of by("projects")) {
    const title = str(record.title);
    if (title == null) continue;
    const when = times(record, now);
    const nextTaskId = okId(record.nextTaskId) ? record.nextTaskId : null;
    if (nextTaskId && !have.tasks.has(nextTaskId)) {
      nextTasks.push({ id: record.id, nextTaskId, updatedAt: when.updatedAt });
    }
    const closedAt = stamp(record.closedAt);
    const row = {
      id: record.id,
      title,
      vision: str(record.vision) ?? "",
      icon: str(record.icon),
      cover: str(record.cover),
      year: intIn(record.year, 1, 9999),
      deadline: dayOrNull(record.deadline),
      status: oneOf<ProjectStatus>(record.status, PROJECT_STATUSES, "active"),
      nextTaskId: nextTaskId && have.tasks.has(nextTaskId) ? nextTaskId : null,
      links: linksOf(record.links),
      obsidianNote: str(record.obsidianNote) ?? "",
      order: num(record.order),
      closedAt,
      ...when,
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.projects).values(row).onConflictDoUpdate({ target: t.projects.id, set });
      await putLinks(sp, record.id, sphereIdsOf(record.sphereIds), have.spheres, "projectId");
    });
    if (!ok) continue;
    have.projects.add(record.id);
    done++;
  }

  for (const { record } of by("milestones")) {
    const title = str(record.title);
    const projectId = ref(record.projectId, have.projects);
    if (title == null || !projectId) continue;
    const row = {
      id: record.id,
      projectId,
      title,
      order: num(record.order),
      achieved: dayOrNull(record.achieved),
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp
        .insert(t.milestones)
        .values(row)
        .onConflictDoUpdate({ target: t.milestones.id, set });
    });
    if (!ok) continue;
    done++;
  }

  for (const { record } of by("tasks")) {
    const title = str(record.title);
    if (title == null) continue;
    const row = {
      id: record.id,
      title,
      note: str(record.note) ?? "",
      projectId: ref(record.projectId, have.projects),
      date: dayOrNull(record.date),
      dayPart: oneOf<Part>(record.dayPart, PARTS, "any"),
      order: num(record.order),
      orderS: num(record.orderS),
      orderP: num(record.orderP),
      orderN: num(record.orderN),
      status: oneOf<TaskStatus>(record.status, TASK_STATUSES, "open"),
      doneAt: stamp(record.doneAt),
      rating: intIn(record.rating, SMALLINT_MIN, SMALLINT_MAX),
      firstPlannedDate: dayOrNull(record.firstPlannedDate),
      carriedCount: intIn(record.carriedCount, 0, INT_MAX) ?? 0,
      nowDay: dayOrNull(record.nowDay),
      repeat: repeatOf(record.repeat),
      repeatDone: daysOf(record.repeatDone),
      repeatSkip: daysOf(record.repeatSkip),
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.tasks).values(row).onConflictDoUpdate({ target: t.tasks.id, set });
      await putLinks(sp, record.id, sphereIdsOf(record.sphereIds), have.spheres, "taskId");
    });
    if (!ok) continue;
    have.tasks.add(record.id);
    done++;
  }

  for (const next of nextTasks) {
    if (!have.tasks.has(next.nextTaskId)) continue;
    await keep((sp) =>
      sp
        .update(t.projects)
        .set({ nextTaskId: next.nextTaskId, updatedAt: next.updatedAt })
        .where(eq(t.projects.id, next.id)),
    );
  }

  for (const { record } of by("habits")) {
    const title = str(record.title);
    const color = str(record.color);
    const kind = oneOf<HabitKind | "">(record.kind, HABIT_KINDS, "");
    if (title == null || color == null || !kind) continue;
    const row = {
      id: record.id,
      title,
      kind,
      dir: oneOf<HabitDir>(record.dir, HABIT_DIRS, "build"),
      goal: num(record.goal) ?? 1,
      unit: str(record.unit) ?? "",
      step: num(record.step),
      weekdays: weekdaysOf(record.weekdays),
      dayPart: oneOf<Part>(record.dayPart, PARTS, "any"),
      color,
      projectId: ref(record.projectId, have.projects),
      archived: bool(record.archived, false),
      // «Учитывать в балансе» (#151): пусто — по типу привычки, не выдумываем
      inBalance: typeof record.inBalance === "boolean" ? record.inBalance : null,
      order: num(record.order),
      orderS: num(record.orderS),
      orderP: num(record.orderP),
      orderN: num(record.orderN),
      nowDay: dayOrNull(record.nowDay),
      startDate: dayOrNull(record.startDate),
      endDate: dayOrNull(record.endDate),
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.habits).values(row).onConflictDoUpdate({ target: t.habits.id, set });
      await putLinks(sp, record.id, sphereIdsOf(record.sphereIds), have.spheres, "habitId");
    });
    if (!ok) continue;
    have.habits.add(record.id);
    done++;
  }

  for (const { record } of by("habitMarks")) {
    const habitId = ref(record.habitId, have.habits);
    const day = dayOrNull(record.day);
    if (!habitId || !day) continue;
    const row = {
      id: record.id,
      habitId,
      day,
      value: num(record.value) ?? 0,
      slip: bool(record.slip, false),
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp
        .insert(t.habitMarks)
        .values(row)
        .onConflictDoUpdate({ target: t.habitMarks.id, set });
    });
    if (!ok) continue;
    done++;
  }

  for (const { record } of by("projectNotes")) {
    const projectId = ref(record.projectId, have.projects);
    const date = dayOrNull(record.date);
    const text = str(record.text);
    if (!projectId || !date || text == null) continue;
    const photoId = ref(record.photoId, have.photos);
    const row = { id: record.id, projectId, date, text, photoId, ...times(record, now) };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp
        .insert(t.projectNotes)
        .values(row)
        .onConflictDoUpdate({ target: t.projectNotes.id, set });
    });
    if (!ok) continue;
    done++;
  }

  for (const { record } of by("outbox")) {
    const kind = oneOf<OutboxKind | "">(record.kind, OUTBOX_KINDS, "");
    const refId = str(record.refId);
    const text = str(record.text);
    const day = dayOrNull(record.day);
    if (!kind || refId == null || text == null || !day) continue;
    const row = {
      id: record.id,
      kind,
      projectId: ref(record.projectId, have.projects),
      refId,
      text,
      day,
      deliveredAt: stamp(record.deliveredAt),
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.outbox).values(row).onConflictDoUpdate({ target: t.outbox.id, set });
    });
    if (!ok) continue;
    done++;
  }

  for (const { record } of by("dayLogs")) {
    const day = dayOrNull(record.day);
    const time =
      typeof record.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(record.time)
        ? record.time
        : null;
    const text = str(record.text);
    if (!day || !time || !text) continue;
    const row = { id: record.id, day, time, text, ...times(record, now) };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.dayLogs).values(row).onConflictDoUpdate({ target: t.dayLogs.id, set });
    });
    if (!ok) continue;
    done++;
  }

  for (const { record } of by("timeLogs")) {
    const entries = entriesFromTimeLog(record);
    for (const e of entries) {
      if (!have.tasks.has(e.taskId)) continue;
      const createdAt = stamp(e.createdAt) ?? now;
      const updatedAt = stamp(e.updatedAt) ?? createdAt;
      const deletedAt = stamp(e.deletedAt);
      await keep((sp) =>
        sp
          .insert(t.timeEntries)
          .values({
            taskId: e.taskId,
            day: e.day,
            minutes: e.minutes,
            createdAt,
            updatedAt,
            deletedAt,
          })
          .onConflictDoUpdate({
            target: [t.timeEntries.taskId, t.timeEntries.day],
            set: { minutes: e.minutes, createdAt, updatedAt, deletedAt },
          }),
      );
    }
    done++;
  }

  return done;
}

export async function indexOf(db: Exec): Promise<CurrentIndex> {
  const snap = await loadSnapshot(db);
  const index: CurrentIndex = {};
  for (const coll of COLLS) {
    const map: Record<string, string> = {};
    for (const rec of snap.data[coll] ?? []) map[rec.id] = String(rec.updatedAt ?? "");
    index[coll] = map;
  }
  return index;
}

export async function previewDump(
  obj: unknown,
): Promise<
  | { ok: true; plan: Pick<ImportPlan, "add" | "upd" | "same" | "bad"> }
  | { ok: false; error: "not-file" | "newer" }
> {
  const read = readDump(obj);
  if (!read.ok) return read;
  const plan = planImport(read.dump, await indexOf(appDb()));
  return { ok: true, plan: { add: plan.add, upd: plan.upd, same: plan.same, bad: plan.bad } };
}

export async function importDump(obj: unknown): Promise<{ done: number; total: number }> {
  const read = readDump(obj);
  if (!read.ok) throw new Error(read.error === "newer" ? "newer" : "not-file");
  return appDb().transaction(async (tx) => {
    const plan = planImport(read.dump, await indexOf(tx));
    const done = await applyPlan(tx, plan.items);
    return { done, total: plan.items.length };
  });
}

export async function wipeAll() {
  await appDb().transaction((tx) => wipeData(tx));
}
