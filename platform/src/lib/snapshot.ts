// "Скачать всё" (Download everything) snapshot file — matches prototype format (prototype snapshot,
// prototype upload). Backups are excluded. Merge rule: newer updatedAt wins,
// existing records are not erased.
// Snapshot parsing for P4 (#174) moved here (#201).

import { cleanSegments, type TimeSegment } from "./parallel-time";
import { isDay } from "./dates";
import { convertHabits } from "./habit-convert";

/** 2 since #657: habits without "Quit" and "Quantity", with earlier plans. */
export const SCHEMA = 2;

/** Minutes in a single time entry — bounded by PostgreSQL integer range. */
const MINUTES_MAX = 2147483647;

/** Prototype collections excluding backups (order matches COLLS in prototype), plus new platform collections. */
export const COLLS = [
  "spheres",
  "projects",
  "milestones",
  "tasks",
  "notes",
  "projectNotes",
  "photos",
  "habits",
  "habitLogs",
  "habitMarks",
  "timeLogs",
  "outbox",
  // Day notes (#48) live in day_logs; prototype had no such store.
  "dayLogs",
  "ideas",
  // Platform-only collections follow prototype collections.
  "diary",
  "sphereRatings",
  "spherePeriodNotes",
] as const;

export type Coll = (typeof COLLS)[number];

/** Record ID validation — matches okId in prototype. */
export function okId(id: unknown): id is string {
  return (
    typeof id === "string" && /^[A-Za-z0-9_.~:@+-]{1,120}$/.test(id) && id !== "." && id !== ".."
  );
}

/** Plain record shape suitable for JSON snapshot files and server functions. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type ProtoRec = {
  id: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  deletedAt?: string | null;
  [key: string]: Json | undefined;
};

/** Settings exported in snapshot files — same fields as prototype. Upload keeps existing settings intact. */
export type SnapshotSettings = {
  id: string;
  createdAt: string | null;
  updatedAt: string | null;
  deletedAt: string | null;
  theme: string;
  groupMode: { m: string; day: string; at: string } | null;
  showRating: boolean;
  spheresSetup: boolean;
  lastExportAt: string | null;
  schemaVersion: number;
};

export type SnapshotFile = {
  app: "Ursa App";
  schemaVersion: number;
  exportedAt: string;
  settings: SnapshotSettings | null;
  data: Partial<Record<Coll, ProtoRec[]>>;
};

export type ReadError = "not-file" | "newer";

export function readDump(
  obj: unknown,
): { ok: true; dump: SnapshotFile } | { ok: false; error: ReadError } {
  if (!obj || typeof obj !== "object") return { ok: false, error: "not-file" };
  const data = (obj as { data?: unknown }).data;
  if (!data || typeof data !== "object" || Array.isArray(data))
    return { ok: false, error: "not-file" };
  const schemaVersion = (obj as { schemaVersion?: unknown }).schemaVersion;
  if (typeof schemaVersion === "number" && schemaVersion > SCHEMA)
    return { ok: false, error: "newer" };
  const dump = obj as SnapshotFile;
  const old = typeof schemaVersion !== "number" || schemaVersion < 2;
  return { ok: true, dump: old ? upgrade(dump) : dump };
}

/** A file written before version 2 with its habits as they are kept now. */
function upgrade(dump: SnapshotFile): SnapshotFile {
  const rows = (coll: Coll): ProtoRec[] => {
    const list = dump.data[coll];
    return Array.isArray(list) ? list : [];
  };
  const fine = (coll: Coll) => rows(coll).filter((r) => r && typeof r === "object" && okId(r.id));
  // Unreadable records stay in the lists: the upload counts them
  const bad = (coll: Coll) => rows(coll).filter((r) => !r || typeof r !== "object" || !okId(r.id));
  const stamps = [...fine("habits"), ...fine("habitMarks")].map((r) => String(r.updatedAt || ""));
  const at = dump.exportedAt || stamps.sort().at(-1) || new Date().toISOString();
  const done = convertHabits(fine("habits"), fine("habitMarks"), at);
  return {
    ...dump,
    schemaVersion: SCHEMA,
    data: {
      ...dump.data,
      habits: [...done.habits, ...bad("habits")],
      habitMarks: [...done.habitMarks, ...bad("habitMarks")],
    },
  };
}

/** Map of record id → updatedAt string (matches prototype comparison). */
export type CurrentIndex = Partial<Record<Coll, Record<string, string>>>;

export type PlanItem = { coll: Coll; record: ProtoRec };

export type ImportPlan = {
  add: number;
  upd: number;
  same: number;
  bad: number;
  items: PlanItem[];
};

export function planTotal(plan: Pick<ImportPlan, "add" | "upd" | "same" | "bad">): number {
  return plan.add + plan.upd + plan.same + plan.bad;
}

/** Matches prototype: insert new records, overwrite older updatedAt, leave newer intact. */
export function planImport(dump: SnapshotFile, current: CurrentIndex): ImportPlan {
  let add = 0;
  let upd = 0;
  let same = 0;
  let bad = 0;
  const items: PlanItem[] = [];
  for (const coll of COLLS) {
    const arr = dump.data?.[coll];
    const rows = Array.isArray(arr) ? arr : [];
    const known = current[coll] ?? {};
    for (const raw of rows) {
      if (!raw || typeof raw !== "object" || !okId((raw as { id?: unknown }).id)) {
        bad++;
        continue;
      }
      const record = raw as ProtoRec;
      const cur = known[record.id];
      if (cur === undefined) {
        add++;
        items.push({ coll, record });
      } else if (String(record.updatedAt || "") > String(cur || "")) {
        upd++;
        items.push({ coll, record });
      } else {
        same++;
      }
    }
  }
  return { add, upd, same, bad, items };
}

export function importConfirmText(plan: Pick<ImportPlan, "add" | "upd" | "same" | "bad">): string {
  const total = planTotal(plan);
  const unread = plan.bad ? `, could not read: ${plan.bad}` : "";
  return (
    `Records in file: ${total}. Will add: ${plan.add}, update: ${plan.upd}, ` +
    `unchanged: ${plan.same}${unread}. Nothing already in the app will be erased.`
  );
}

/** Snapshot filename matching prototype: ursa-app-YYYY-MM-DD.json in device local time. */
export function exportFileName(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `ursa-app-${y}-${m}-${d}.json`;
}

export type TimeEntryLike = {
  taskId: string;
  day: string;
  minutes: number;
  /** Running stretches recorded by the timer (#618) */
  segments?: TimeSegment[] | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/** Build prototype monthly record (timeLogs/YYYY-MM) from time_entries rows, skipping deleted minutes. */
export function timeLogsFromEntries(entries: TimeEntryLike[]): ProtoRec[] {
  const byMonth = new Map<string, TimeEntryLike[]>();
  for (const e of entries) {
    const month = e.day.slice(0, 7);
    const list = byMonth.get(month) ?? [];
    list.push(e);
    byMonth.set(month, list);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, list]) => {
      const days: Record<string, Record<string, number>> = {};
      const segments: Record<string, Record<string, TimeSegment[]>> = {};
      let created = list[0]!.createdAt;
      let updated = list[0]!.updatedAt;
      let allDeleted = true;
      let deletedAt: string | null = null;
      for (const e of list) {
        if (!e.deletedAt) {
          allDeleted = false;
          const day = (days[e.day] ??= {});
          day[e.taskId] = e.minutes;
          if (e.segments?.length) (segments[e.day] ??= {})[e.taskId] = e.segments;
        } else if (!deletedAt || e.deletedAt > deletedAt) {
          deletedAt = e.deletedAt;
        }
        if (e.createdAt < created) created = e.createdAt;
        if (e.updatedAt > updated) updated = e.updatedAt;
      }
      return {
        id,
        days,
        ...(Object.keys(segments).length ? { segments } : {}),
        createdAt: created,
        updatedAt: updated,
        deletedAt: allDeleted ? (deletedAt ?? updated) : null,
      };
    });
}

/** Inverse conversion: monthly timeLog days → time_entries rows; updatedAt inherited from monthly record. */
export function entriesFromTimeLog(rec: ProtoRec): TimeEntryLike[] {
  const days = rec.days;
  if (!days || typeof days !== "object" || Array.isArray(days)) return [];
  const createdAt = typeof rec.createdAt === "string" ? rec.createdAt : "";
  const updatedAt = typeof rec.updatedAt === "string" ? rec.updatedAt : createdAt;
  const deletedAt = typeof rec.deletedAt === "string" ? rec.deletedAt : null;
  const out: TimeEntryLike[] = [];
  const segments = (rec.segments ?? {}) as Record<string, Record<string, unknown> | undefined>;
  for (const [day, tasks] of Object.entries(days)) {
    // Only valid calendar dates: PostgreSQL date column rejects e.g. "2026-02-31" (#326).
    if (!isDay(day) || !tasks || typeof tasks !== "object") continue;
    for (const [taskId, minutes] of Object.entries(tasks)) {
      if (!okId(taskId) || typeof minutes !== "number" || !Number.isFinite(minutes)) continue;
      if (Math.abs(Math.round(minutes)) > MINUTES_MAX) continue;
      out.push({
        taskId,
        day,
        minutes: Math.round(minutes),
        segments: cleanSegments(segments[day]?.[taskId]),
        createdAt: createdAt || updatedAt,
        updatedAt: updatedAt || createdAt,
        deletedAt,
      });
    }
  }
  return out;
}
