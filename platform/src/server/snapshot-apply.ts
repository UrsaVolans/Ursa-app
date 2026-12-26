// "Upload from file" (#201): merge the import plan into the database — applyPlan (#330: extracted from snapshot.ts).
// Each record runs in its own savepoint: if the database rejects an invalid one, the rest remain.
// Values from the file are converted to column values by functions in snapshot-values.ts.
import { and, eq } from "drizzle-orm";
import type { appDb } from "~/db/client";
import * as t from "~/db/schema";
import { isMoodWord, normalizeEnergy } from "~/lib/day-state";
import { GROWN_KINDS, type GrownKind } from "~/lib/ideas";
import { keptTime } from "~/lib/task-time";
import { type Coll, type PlanItem, entriesFromTimeLog, okId } from "~/lib/snapshot";
import {
  HABIT_DIRS,
  HABIT_KINDS,
  habitPlansOf,
  INT_MAX,
  OUTBOX_KINDS,
  PARTS,
  PROJECT_STATUSES,
  SMALLINT_MAX,
  SMALLINT_MIN,
  TASK_STATUSES,
  type HabitDir,
  type HabitKind,
  type OutboxKind,
  type Part,
  type ProjectStatus,
  type TaskStatus,
  bool,
  dayOrNull,
  daysOf,
  intIn,
  linksOf,
  num,
  oneOf,
  repeatOf,
  sphereIdsOf,
  stamp,
  str,
  times,
  weekdaysOf,
} from "./snapshot-values";

export type Db = ReturnType<typeof appDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Exec = Db | Tx;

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

/** Merge the plan into the database. Invalid records are skipped; the rest remain. */
export async function applyPlan(tx: Tx, items: PlanItem[], now = new Date()): Promise<number> {
  const have = await haveNow(tx);
  const by = (coll: Coll) => items.filter((i) => i.coll === coll);
  let done = 0;
  // Each record runs in its own savepoint: what the database rejects (#326)
  // is rolled back individually while the rest of the import continues.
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

  // Diary (#158): record id is the day itself; skip entries where they disagree.
  for (const { record } of by("diary")) {
    const day = dayOrNull(record.day);
    if (!day || record.id !== day) continue;
    const mood = num(record.mood);
    const row = {
      id: day,
      day,
      text: str(record.text) ?? "",
      mood: mood != null && Number.isInteger(mood) && mood >= 1 && mood <= 5 ? mood : null,
      moodLabel: isMoodWord(record.moodLabel) ? record.moodLabel : null,
      energy: normalizeEnergy(num(record.energy)),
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
  // The current stage and the pinned note point at records written after the projects.
  const projectPicks: {
    id: string;
    updatedAt: Date;
    currentStageId: string | null;
    pinnedNoteId: string | null;
  }[] = [];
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
      years: Array.isArray(record.years)
        ? record.years.map((y) => intIn(y, 1, 9999)).filter((y): y is number => y !== null)
        : null,
      focusYears: Array.isArray(record.focusYears)
        ? record.focusYears.map((y) => intIn(y, 1, 9999)).filter((y): y is number => y !== null)
        : null,
      deadline: dayOrNull(record.deadline),
      status: oneOf<ProjectStatus>(record.status, PROJECT_STATUSES, "active"),
      nextTaskId: nextTaskId && have.tasks.has(nextTaskId) ? nextTaskId : null,
      links: linksOf(record.links),
      obsidianNote: str(record.obsidianNote) ?? "",
      order: num(record.order),
      starred: bool(record.starred, false),
      closedAt,
      ...when,
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.projects).values(row).onConflictDoUpdate({ target: t.projects.id, set });
      await putLinks(sp, record.id, sphereIdsOf(record.sphereIds), have.spheres, "projectId");
    });
    if (!ok) continue;
    projectPicks.push({
      id: record.id,
      updatedAt: when.updatedAt,
      currentStageId: okId(record.currentStageId) ? record.currentStageId : null,
      pinnedNoteId: okId(record.pinnedNoteId) ? record.pinnedNoteId : null,
    });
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
    const date = dayOrNull(record.date);
    const dayPart = oneOf<Part>(record.dayPart, PARTS, "any");
    const row = {
      id: record.id,
      title,
      note: str(record.note) ?? "",
      projectId: ref(record.projectId, have.projects),
      date,
      dayPart,
      time: keptTime(date, dayPart, record.time),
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
      pastPlans: habitPlansOf(record.pastPlans),
      dayPart: oneOf<Part>(record.dayPart, PARTS, "any"),
      color,
      icon: str(record.icon),
      projectId: ref(record.projectId, have.projects),
      archived: bool(record.archived, false),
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
    const photoIds = Array.isArray(record.photoIds)
      ? record.photoIds.map((id) => ref(id, have.photos)).filter((id): id is string => id !== null)
      : null;
    const row = {
      id: record.id,
      projectId,
      date,
      text,
      photoId: photoIds?.[0] ?? photoId,
      photoIds: photoIds?.length ? photoIds : null,
      ...times(record, now),
    };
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

  for (const { id, updatedAt, currentStageId, pinnedNoteId } of projectPicks) {
    // Only a stage and a note of the same project; anything else leaves the field empty.
    const [stage] = currentStageId
      ? await tx
          .select({ id: t.milestones.id })
          .from(t.milestones)
          .where(and(eq(t.milestones.id, currentStageId), eq(t.milestones.projectId, id)))
      : [];
    const [note] = pinnedNoteId
      ? await tx
          .select({ id: t.projectNotes.id })
          .from(t.projectNotes)
          .where(and(eq(t.projectNotes.id, pinnedNoteId), eq(t.projectNotes.projectId, id)))
      : [];
    await keep((sp) =>
      sp
        .update(t.projects)
        .set({ currentStageId: stage?.id ?? null, pinnedNoteId: note?.id ?? null, updatedAt })
        .where(eq(t.projects.id, id)),
    );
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

  for (const { record } of by("ideas")) {
    const day = dayOrNull(record.day);
    const text = str(record.text);
    if (!day || !text) continue;
    // What it became goes together: a kind without a record, or the other way round, means nothing
    const kind = oneOf<GrownKind | "">(record.grownKind, GROWN_KINDS, "");
    const grown =
      kind && okId(record.grownId) ? { grownKind: kind, grownId: record.grownId } : null;
    const row = {
      id: record.id,
      day,
      text,
      grownKind: grown?.grownKind ?? null,
      grownId: grown?.grownId ?? null,
      keptDay: dayOrNull(record.keptDay),
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp.insert(t.ideas).values(row).onConflictDoUpdate({ target: t.ideas.id, set });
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
            segments: e.segments ?? null,
            createdAt,
            updatedAt,
            deletedAt,
          })
          .onConflictDoUpdate({
            target: [t.timeEntries.taskId, t.timeEntries.day],
            set: {
              minutes: e.minutes,
              segments: e.segments ?? null,
              createdAt,
              updatedAt,
              deletedAt,
            },
          }),
      );
    }
    done++;
  }

  for (const { record } of by("sphereRatings")) {
    const sphereId = ref(record.sphereId, have.spheres);
    const day = dayOrNull(record.day);
    const value = intIn(record.value, 0, 10);
    if (!sphereId || !day || value == null) continue;
    const row = { id: record.id, sphereId, day, value, ...times(record, now) };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp
        .insert(t.sphereRatings)
        .values(row)
        .onConflictDoUpdate({ target: t.sphereRatings.id, set });
    });
    if (!ok) continue;
    done++;
  }

  for (const { record } of by("spherePeriodNotes")) {
    const sphereId = ref(record.sphereId, have.spheres);
    const periodKey = str(record.periodKey);
    if (!sphereId || !periodKey) continue;
    const row = {
      id: record.id,
      sphereId,
      periodKey,
      text: str(record.text) ?? "",
      ...times(record, now),
    };
    const { id: _id, ...set } = row;
    const ok = await keep(async (sp) => {
      await sp
        .insert(t.spherePeriodNotes)
        .values(row)
        .onConflictDoUpdate({ target: t.spherePeriodNotes.id, set });
    });
    if (!ok) continue;
    done++;
  }

  return done;
}
