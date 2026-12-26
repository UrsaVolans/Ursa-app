// "Download everything" / "Upload from file" / "Erase everything" (P5.13, #201).
// File format matches snapshot() in the prototype. Task time is monthly in the file (timeLogs),
// and one row per task per day in the database. "Erase" preserves settings and sessions.
// Scheduled backups are not here (P6): in the summary they show "not yet".
// Here: export, summary, "Erase", and server function entry points. Database merge is in
// snapshot-apply.ts, and file-to-column values are in snapshot-values.ts (#330).
import { count, eq, isNull } from "drizzle-orm";
import { appDb } from "~/db/client";
import * as t from "~/db/schema";
import {
  COLLS,
  type CurrentIndex,
  type ImportPlan,
  type ProtoRec,
  type SnapshotFile,
  type TimeEntryLike,
  planImport,
  readDump,
  SCHEMA,
  timeLogsFromEntries,
} from "~/lib/snapshot";
import { type Exec, type Tx, applyPlan } from "./snapshot-apply";

export { applyPlan };

export type DataSummary = { records: number; lastExportAt: string | null };

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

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
    ideaRows,
    leftoverRows,
    settingsRows,
    diaryRows,
    sphereRatingRows,
    spherePeriodNoteRows,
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
    db.select().from(t.ideas),
    db.select().from(t.leftovers),
    db.select().from(t.settings),
    db.select().from(t.diary),
    db.select().from(t.sphereRatings),
    db.select().from(t.spherePeriodNotes),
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
    segments: r.segments,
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
    schemaVersion: SCHEMA,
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
      })),
      projects: projectRows.map((r) => ({
        ...base(r),
        title: r.title,
        vision: r.vision,
        icon: r.icon,
        cover: r.cover,
        year: r.year,
        years: r.years,
        focusYears: r.focusYears,
        deadline: r.deadline,
        status: r.status,
        nextTaskId: r.nextTaskId,
        currentStageId: r.currentStageId,
        pinnedNoteId: r.pinnedNoteId,
        links: r.links,
        obsidianNote: r.obsidianNote,
        order: r.order,
        starred: r.starred,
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
        time: r.time,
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
        photoIds: r.photoIds,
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
        pastPlans: r.pastPlans,
        dayPart: r.dayPart,
        color: r.color,
        icon: r.icon,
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
      ideas: ideaRows.map((r) => ({
        ...base(r),
        day: r.day,
        text: r.text,
        grownKind: r.grownKind,
        grownId: r.grownId,
        keptDay: r.keptDay,
      })),
      // Diary (#158): one entry per day, record id is the day itself.
      diary: diaryRows.map((r) => ({
        ...base(r),
        day: r.day,
        text: r.text,
        mood: r.mood,
        moodLabel: r.moodLabel,
        energy: r.energy,
        fav: r.fav,
        photoId: r.photoId,
      })),
      sphereRatings: sphereRatingRows.map((r) => ({
        ...base(r),
        sphereId: r.sphereId,
        day: r.day,
        value: r.value,
      })),
      spherePeriodNotes: spherePeriodNoteRows.map((r) => ({
        ...base(r),
        sphereId: r.sphereId,
        periodKey: r.periodKey,
        text: r.text,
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
    ideas,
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
    n(db.select({ n: count() }).from(t.ideas).where(isNull(t.ideas.deletedAt))),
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
      ideas +
      diaryCount +
      months.size +
      leftoverLive,
    lastExportAt: iso(settingsRows[0]?.lastExportAt ?? null),
  };
}

/** Erase records. Settings and sessions remain, matching "Erase everything" in the prototype. */
export async function wipeData(tx: Tx) {
  await tx.delete(t.timeEntries);
  await tx.delete(t.habitMarks);
  await tx.delete(t.habitSpheres);
  await tx.delete(t.habits);
  await tx.delete(t.taskSpheres);
  await tx.update(t.projects).set({ nextTaskId: null, currentStageId: null, pinnedNoteId: null });
  await tx.delete(t.tasks);
  await tx.delete(t.projectNotes);
  await tx.delete(t.diary);
  await tx.delete(t.photos);
  await tx.delete(t.milestones);
  await tx.delete(t.outbox);
  await tx.delete(t.dayLogs);
  await tx.delete(t.ideas);
  await tx.delete(t.projectSpheres);
  await tx.delete(t.projects);
  await tx.delete(t.spherePeriodNotes);
  await tx.delete(t.sphereRatings);
  await tx.delete(t.spheres);
  await tx.delete(t.leftovers);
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
