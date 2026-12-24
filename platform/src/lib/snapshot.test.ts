import { describe, expect, test } from "bun:test";
import {
  SCHEMA,
  entriesFromTimeLog,
  exportFileName,
  importConfirmText,
  planImport,
  planTotal,
  readDump,
  timeLogsFromEntries,
} from "./snapshot";

const rec = (id: string, updatedAt: string) => ({ id, updatedAt, title: "дело" });

describe("Download everything file", () => {
  test("a file of version 1 is read with its habits as they are kept now (#657)", () => {
    const stamps = { createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z" };
    const habit = {
      id: "h",
      title: "Sweets",
      kind: "yesno",
      dir: "quit",
      startDate: "2026-12-08",
      ...stamps,
    };
    const file = { app: "ursa", schemaVersion: 1, exportedAt: "2026-12-10T12:00:00.000Z" };
    const read = readDump({ ...file, data: { habits: [habit], habitMarks: [] } });
    if (!read.ok) throw new Error("the file is not read");
    expect(read.dump.schemaVersion).toBe(SCHEMA);
    expect(read.dump.data.habits?.[0]).toMatchObject({ kind: "yesno", dir: "build" });
    expect(read.dump.data.habitMarks?.map((m) => m.day)).toEqual(["2026-12-08", "2026-12-09"]);
    // Read once more, now as a file of this version, it stays the same
    expect(readDump(read.dump)).toEqual(read);
  });

  test("foreign files and newer schema versions are rejected", () => {
    expect(readDump(null).ok).toBe(false);
    expect(readDump({ app: "Ursa App" }).ok).toBe(false);
    expect(readDump({ data: [] }).ok).toBe(false);
    const newer = readDump({ data: {}, schemaVersion: SCHEMA + 1 });
    expect(newer.ok).toBe(false);
    if (!newer.ok) expect(newer.error).toBe("newer");
  });

  test("merge: adds new, updates newer, keeps existing, skips malformed ids", () => {
    const dump = readDump({
      data: {
        tasks: [
          rec("new-1", "2026-12-08T10:00:00.000Z"),
          rec("old-1", "2026-12-08T12:00:00.000Z"),
          rec("same-1", "2026-12-01T00:00:00.000Z"),
          { id: "../nope", updatedAt: "2026-12-08T00:00:00.000Z" },
          { title: "без номера" },
        ],
      },
    });
    expect(dump.ok).toBe(true);
    if (!dump.ok) return;
    const plan = planImport(dump.dump, {
      tasks: {
        "old-1": "2026-12-08T09:00:00.000Z",
        "same-1": "2026-12-02T00:00:00.000Z",
      },
    });
    expect(plan.add).toBe(1);
    expect(plan.upd).toBe(1);
    expect(plan.same).toBe(1);
    expect(plan.bad).toBe(2);
    expect(plan.items.map((i) => i.record.id)).toEqual(["new-1", "old-1"]);
    expect(importConfirmText(plan)).toContain("Will add: 1");
    expect(importConfirmText(plan)).toContain("could not read: 2");
    expect(planTotal(plan)).toBe(5);
  });

  test("empty and duplicate uploads produce distinct messages", () => {
    expect(planTotal({ add: 0, upd: 0, same: 0, bad: 0 })).toBe(0);
    expect(planTotal({ add: 0, upd: 0, same: 2, bad: 0 })).toBe(2);
  });

  test("task minutes pack into monthly logs and unpack back", () => {
    const logs = timeLogsFromEntries([
      {
        taskId: "t1",
        day: "2026-12-08",
        minutes: 30,
        createdAt: "2026-12-08T08:00:00.000Z",
        updatedAt: "2026-12-08T09:00:00.000Z",
        deletedAt: null,
      },
      {
        taskId: "t2",
        day: "2026-12-08",
        minutes: 15,
        createdAt: "2026-12-08T08:00:00.000Z",
        updatedAt: "2026-12-08T11:00:00.000Z",
        deletedAt: null,
      },
      {
        taskId: "gone",
        day: "2026-11-01",
        minutes: 5,
        createdAt: "2026-11-01T08:00:00.000Z",
        updatedAt: "2026-11-02T08:00:00.000Z",
        deletedAt: "2026-11-03T08:00:00.000Z",
      },
    ]);
    expect(logs.map((l) => l.id)).toEqual(["2026-11", "2026-12"]);
    const dec = logs[1]!;
    expect(dec.days).toEqual({ "2026-12-08": { t1: 30, t2: 15 } });
    expect(dec.updatedAt).toBe("2026-12-08T11:00:00.000Z");
    expect(dec.deletedAt).toBeNull();
    expect(logs[0]!.deletedAt).toBe("2026-11-03T08:00:00.000Z");
    expect(entriesFromTimeLog(dec).map((e) => [e.taskId, e.minutes, e.updatedAt])).toEqual([
      ["t1", 30, "2026-12-08T11:00:00.000Z"],
      ["t2", 15, "2026-12-08T11:00:00.000Z"],
    ]);
  });

  test("timer stretches survive the monthly log; broken ones are dropped (#618)", () => {
    const at = "2026-12-08T08:00:00.000Z";
    const entry = { day: "2026-12-08", minutes: 1, createdAt: at, updatedAt: at, deletedAt: null };
    const [log] = timeLogsFromEntries([
      { ...entry, taskId: "t1", segments: [[0, 60_000]] },
      { ...entry, taskId: "t2" },
    ]);
    expect(entriesFromTimeLog(log!).map((e) => e.segments)).toEqual([[[0, 60_000]], null]);
    const broken = { ...log!, segments: { "2026-12-08": { t1: [[5, 1]] } } };
    expect(entriesFromTimeLog(broken)[0]!.segments).toBeNull();
  });

  test("filename matches prototype", () => {
    expect(exportFileName(new Date(2026, 11, 8, 15, 4))).toBe("ursa-app-2026-12-08.json");
  });
});
