// Файл «Скачать всё» — тот же формат, что в прототипе (app/js/store.js snapshot,
// app/js/settings.js загрузка). Бэкапы в файл не входят. Слияние: свежая правка
// побеждает, уже существующее не стирается.
// Разбор, который должна была дать П4 (#174), снят вместе с переносом — он живёт здесь (#201).

import { isDay } from "./dates";

export const SCHEMA = 1;

/** Минуты в одной записи времени — в границах колонки integer. */
const MINUTES_MAX = 2147483647;

/** Ящики прототипа, кроме бэкапов (порядок — как COLLS в app/js/store.js), и новые ящики платформы. */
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
  // Заметки дня (#48) — своя таблица day_logs; в прототипе такого ящика не было.
  "dayLogs",
  // Новые ящики платформы — после ящиков прототипа.
  "diary",
] as const;

export type Coll = (typeof COLLS)[number];

/** Номер записи — как okId в прототипе. */
export function okId(id: unknown): id is string {
  return (
    typeof id === "string" && /^[A-Za-z0-9_.~:@+-]{1,120}$/.test(id) && id !== "." && id !== ".."
  );
}

/** То, что спокойно уходит в файл и через серверную функцию. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type ProtoRec = {
  id: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  deletedAt?: string | null;
  [key: string]: Json | undefined;
};

/** Настройки в файле — те же поля, что в прототипе. «Загрузить» их не затирает. */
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
  return { ok: true, dump: obj as SnapshotFile };
}

/** id → «изменено» (строка, как сравнивает прототип). */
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

/** Как в app/js/settings.js: новая запись — добавить, свежее «изменено» — обновить, иначе не трогать. */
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
  const unread = plan.bad ? `, не прочиталось: ${plan.bad}` : "";
  return (
    `В файле записей: ${total}. Добавится: ${plan.add}, обновится: ${plan.upd}, ` +
    `без изменений: ${plan.same}${unread}. Ничего из того, что уже есть, не сотрётся.`
  );
}

/** Имя файла, как в прототипе: ursa-app-ГГГГ-ММ-ДД.json по часам телефона. */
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
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/** Помесячная запись прототипа (timeLogs/2026-11) из строк time_entries. Удалённые минуты в дни не входят. */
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
      let created = list[0]!.createdAt;
      let updated = list[0]!.updatedAt;
      let allDeleted = true;
      let deletedAt: string | null = null;
      for (const e of list) {
        if (!e.deletedAt) {
          allDeleted = false;
          const day = (days[e.day] ??= {});
          day[e.taskId] = e.minutes;
        } else if (!deletedAt || e.deletedAt > deletedAt) {
          deletedAt = e.deletedAt;
        }
        if (e.createdAt < created) created = e.createdAt;
        if (e.updatedAt > updated) updated = e.updatedAt;
      }
      return {
        id,
        days,
        createdAt: created,
        updatedAt: updated,
        deletedAt: allDeleted ? (deletedAt ?? updated) : null,
      };
    });
}

/** Обратно: дни помесячной записи → строки времени. «Изменено» у всех — от записи месяца. */
export function entriesFromTimeLog(rec: ProtoRec): TimeEntryLike[] {
  const days = rec.days;
  if (!days || typeof days !== "object" || Array.isArray(days)) return [];
  const createdAt = typeof rec.createdAt === "string" ? rec.createdAt : "";
  const updatedAt = typeof rec.updatedAt === "string" ? rec.updatedAt : createdAt;
  const deletedAt = typeof rec.deletedAt === "string" ? rec.deletedAt : null;
  const out: TimeEntryLike[] = [];
  for (const [day, tasks] of Object.entries(days)) {
    // Только настоящие даты: «2026-02-31» колонка date не примет (#326).
    if (!isDay(day) || !tasks || typeof tasks !== "object") continue;
    for (const [taskId, minutes] of Object.entries(tasks)) {
      if (!okId(taskId) || typeof minutes !== "number" || !Number.isFinite(minutes)) continue;
      if (Math.abs(Math.round(minutes)) > MINUTES_MAX) continue;
      out.push({
        taskId,
        day,
        minutes: Math.round(minutes),
        createdAt: createdAt || updatedAt,
        updatedAt: updatedAt || createdAt,
        deletedAt,
      });
    }
  }
  return out;
}
