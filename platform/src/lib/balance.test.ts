import { describe, expect, test } from "bun:test";
import {
  type BalanceData,
  type BalanceHabit,
  type BalanceTask,
  balanceActiveDay,
  balanceActiveDays,
  balanceGrown,
  balanceMinutesByDay,
  balanceRhythm,
  balanceShares,
  habitInBalance,
  NO_SPHERE,
  taskDoneDay,
  taskDoneDays,
} from "./balance";
import type { HabitMarkRecord } from "./habits";
import type { TimeEntry } from "./today-board";

// Everything here is fictitious. Week 2026-12-07 (Mon) … 2026-12-13 (Sun); previous week 2026-11-30 … 2026-12-06.
const MON = "2026-12-07";
const TUE = "2026-12-08";
const WED = "2026-12-09";
const SUN = "2026-12-13";
const TODAY = "2026-12-20";

const spheres = [
  { id: "здоровье", order: 1 },
  { id: "дом", order: 2 },
  { id: "работа", order: 3 },
  { id: "старая", order: 4, archived: true },
];

let n = 0;
function task(extra: Partial<BalanceTask> = {}): BalanceTask {
  return {
    id: `t${++n}`,
    status: "done",
    date: MON,
    doneAt: null,
    deletedAt: null,
    sphereIds: ["здоровье"],
    ...extra,
  };
}

const time = (taskId: string, day: string, minutes: number): TimeEntry => ({
  taskId,
  day,
  minutes,
  deletedAt: null,
});

function habit(id: string, extra: Partial<BalanceHabit> = {}): BalanceHabit {
  return {
    id,
    title: id,
    kind: "count",
    dir: "build",
    goal: 3,
    color: "#4CC38A",
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    startDate: "2026-11-01",
    sphereIds: ["здоровье"],
    archived: false,
    deletedAt: null,
    ...extra,
  };
}

const mark = (habitId: string, day: string, value: number, slip = false): HabitMarkRecord => ({
  id: `${habitId}_${day}`,
  habitId,
  day,
  value,
  slip,
  deletedAt: null,
});

function data(extra: Partial<BalanceData> = {}): BalanceData {
  return {
    tasks: [],
    timeEntries: [],
    habits: [],
    habitMarks: [],
    spheres,
    today: TODAY,
    ...extra,
  };
}

const shareOf = (rows: ReturnType<typeof balanceShares>, id: string) =>
  rows.find((r) => r.id === id);
const sum = (rows: ReturnType<typeof balanceShares>) => rows.reduce((a, r) => a + r.share, 0);

describe("active day", () => {
  test("completing a sphere task makes its day active for that sphere only", () => {
    const d = data({ tasks: [task()] });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(true);
    expect(balanceActiveDay("здоровье", TUE, d)).toBe(false);
    expect(balanceActiveDay("дом", MON, d)).toBe(false);
  });

  test("15 minutes on a sphere's tasks counts without completion; 10 minutes does not", () => {
    const open = task({ status: "open" });
    const d = data({
      tasks: [open],
      timeEntries: [time(open.id, MON, 15), time(open.id, TUE, 10)],
    });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(true);
    expect(balanceActiveDay("здоровье", TUE, d)).toBe(false);
  });

  test("daily minutes sum across sphere tasks: 10 + 5 reaches active threshold", () => {
    const a = task({ status: "open" });
    const b = task({ status: "open" });
    const d = data({ tasks: [a, b], timeEntries: [time(a.id, MON, 10), time(b.id, MON, 5)] });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(true);
  });

  test("minutes count on entry day rather than task date", () => {
    const moved = task({ status: "open", date: WED });
    const d = data({ tasks: [moved], timeEntries: [time(moved.id, MON, 30)] });
    expect(balanceActiveDays("здоровье", MON, SUN, d)).toEqual([MON]);
  });

  test("deleted tasks, deleted time entries, and cancelled tasks are excluded", () => {
    const gone = task({ deletedAt: new Date("2026-12-08T10:00:00Z") });
    const cancelled = task({ status: "cancelled" });
    const open = task({ status: "open" });
    const d = data({
      tasks: [gone, cancelled, open],
      timeEntries: [time(gone.id, TUE, 60), { ...time(open.id, WED, 60), deletedAt: "2026-12-09" }],
    });
    expect(balanceActiveDays("здоровье", MON, SUN, d)).toEqual([]);
  });

  test("marked habit activates its day; zero mark does not", () => {
    const d = data({
      habits: [habit("вода")],
      habitMarks: [mark("вода", MON, 1), mark("вода", TUE, 0)],
    });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(true);
    expect(balanceActiveDay("здоровье", TUE, d)).toBe(false);
  });

  test("habit with inBalance: false does not activate the day", () => {
    const d = data({
      habits: [habit("вода", { inBalance: false })],
      habitMarks: [mark("вода", MON, 3)],
    });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(false);
  });

  test("mark on an unscheduled weekday is ignored (habitOnDay)", () => {
    // Tuesdays only (1).
    const d = data({
      habits: [habit("бег", { weekdays: [1] })],
      habitMarks: [mark("бег", MON, 1)],
    });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(false);
  });

  test("dateless task counts on doneAt day; before 04:00 counts as yesterday", () => {
    // 2026-12-09 01:30 Helsinki (UTC+2) is still Tuesday.
    const late = task({ date: null, doneAt: "2026-12-08T23:30:00Z" });
    expect(taskDoneDay(late)).toBe(TUE);
    expect(balanceActiveDays("здоровье", MON, SUN, data({ tasks: [late] }))).toEqual([TUE]);
  });
});

describe("repeating task (#337)", () => {
  const daily = { unit: "day", every: 1 };
  test("each completed occurrence counts on its own day even without minutes while series stays open", () => {
    const week = [MON, TUE, WED, "2026-12-10", "2026-12-11", "2026-12-12", SUN];
    const t = task({ status: "open", date: MON, repeat: daily, repeatDone: week });
    expect(taskDoneDays(t)).toEqual(week);
    expect(balanceActiveDays("здоровье", MON, SUN, data({ tasks: [t] }))).toEqual(week);
  });
  test("done status on a series does not add an extra start day", () => {
    const t = task({ status: "done", date: MON, repeat: daily, repeatDone: [WED] });
    expect(balanceActiveDays("здоровье", MON, SUN, data({ tasks: [t] }))).toEqual([WED]);
  });
  test("each occurrence counts as 1 item in shares", () => {
    const t = task({ status: "open", date: MON, repeat: daily, repeatDone: [MON, TUE] });
    expect(balanceShares(MON, SUN, data({ tasks: [t] }))[0]?.count).toBe(2);
  });
  test("deleted repeating task is ignored", () => {
    const t = task({ date: MON, repeat: daily, repeatDone: [MON], deletedAt: "2026-12-10" });
    expect(taskDoneDays(t)).toEqual([]);
  });
});

describe("quit habits", () => {
  test("excluded from active days and shares by default", () => {
    const quit = habit("сладкое", { kind: "yesno", dir: "quit", goal: 1 });
    expect(habitInBalance(quit)).toBe(false);
    const d = data({ habits: [quit] });
    expect(balanceRhythm("здоровье", MON, SUN, d)).toBe(0);
    expect(balanceShares(MON, SUN, d)).toEqual([]);
  });

  test("with explicit inBalance: true, counts every past day without a slip", () => {
    const quit = habit("сладкое", { kind: "yesno", dir: "quit", goal: 1, inBalance: true });
    expect(habitInBalance(quit)).toBe(true);
    const d = data({ habits: [quit], habitMarks: [mark("сладкое", TUE, 1, true)], today: WED });
    // Mon and Wed are clean, Tue had a slip, Thu…Sun are in the future.
    expect(balanceActiveDays("здоровье", MON, SUN, d)).toEqual([MON, WED]);
  });

  test("build habits count without inBalance (added in #151)", () => {
    expect(habitInBalance(habit("вода"))).toBe(true);
    expect(habitInBalance(habit("вода", { inBalance: null }))).toBe(true);
  });
});

describe("shares", () => {
  test("task in two spheres splits shares evenly and counts in rhythm for both", () => {
    const both = task({ sphereIds: ["здоровье", "дом"] });
    const d = data({ tasks: [both], timeEntries: [time(both.id, MON, 60)] });
    const rows = balanceShares(MON, SUN, d);
    expect(shareOf(rows, "здоровье")).toMatchObject({ time: 30, count: 0.5, share: 50 });
    expect(shareOf(rows, "дом")).toMatchObject({ time: 30, count: 0.5, share: 50 });
    expect(balanceRhythm("здоровье", MON, SUN, d)).toBe(1);
    expect(balanceRhythm("дом", MON, SUN, d)).toBe(1);
  });

  test("share is the average of time share and item share; total equals 100", () => {
    const a = task({ sphereIds: ["здоровье"] });
    const b = task({ sphereIds: ["дом"], date: TUE });
    const c = task({ sphereIds: ["дом"], date: WED });
    const d = data({ tasks: [a, b, c], timeEntries: [time(a.id, MON, 90), time(b.id, TUE, 30)] });
    const rows = balanceShares(MON, SUN, d);
    // "здоровье": time 90/120 = 75%, items 1/3 ≈ 33% → 54%; "дом": 25% and 67% → 46%.
    expect(shareOf(rows, "здоровье")).toMatchObject({ time: 90, count: 1, share: 54 });
    expect(shareOf(rows, "дом")).toMatchObject({ time: 30, count: 2, share: 46 });
    expect(sum(rows)).toBe(100);
  });

  test("three equal spheres distribute as 34 + 33 + 33 = 100", () => {
    const d = data({
      tasks: [
        task({ sphereIds: ["здоровье"] }),
        task({ sphereIds: ["дом"] }),
        task({ sphereIds: ["работа"] }),
      ],
    });
    const rows = balanceShares(MON, SUN, d);
    expect(rows.map((r) => r.share).sort()).toEqual([33, 33, 34]);
    expect(sum(rows)).toBe(100);
  });

  test("tasks without sphere form a trailing none row; project spheres are not inherited", () => {
    // Task from a project without its own spheres has no sphere even if the project has spheres.
    const loose = task({ sphereIds: [] });
    const rows = balanceShares(MON, SUN, data({ tasks: [loose, task(), task()] }));
    expect(rows.map((r) => r.id)).toEqual(["здоровье", NO_SPHERE]);
    expect(shareOf(rows, NO_SPHERE)).toMatchObject({ count: 1, share: 33 });
  });

  test("habit with inBalance: false is excluded from shares", () => {
    const d = data({
      tasks: [task({ sphereIds: ["дом"] })],
      habits: [habit("вода", { inBalance: false })],
      habitMarks: [mark("вода", MON, 3)],
    });
    expect(balanceShares(MON, SUN, d).map((r) => r.id)).toEqual(["дом"]);
  });

  test("count habit contributes 1 item per day; timed habit adds minutes and 1 item", () => {
    const d = data({
      habits: [
        habit("шаги", { kind: "amount", goal: 10000, sphereIds: ["здоровье"] }),
        habit("уборка", { kind: "time", goal: 30, sphereIds: ["дом"] }),
      ],
      habitMarks: [mark("шаги", MON, 8000), mark("шаги", TUE, 12000), mark("уборка", MON, 45)],
    });
    const rows = balanceShares(MON, SUN, d);
    expect(shareOf(rows, "здоровье")).toMatchObject({ time: 0, count: 2 });
    expect(shareOf(rows, "дом")).toMatchObject({ time: 45, count: 1 });
    expect(sum(rows)).toBe(100);
  });

  test("archived sphere stays in past periods and drops out of current period", () => {
    const old = task({ sphereIds: ["старая"] });
    const shared = task({ sphereIds: ["старая", "дом"] });
    const tasks = [old, shared];

    const past = balanceShares(MON, SUN, data({ tasks }));
    expect(shareOf(past, "старая")).toMatchObject({ count: 1.5, archived: true });
    expect(shareOf(past, "дом")).toMatchObject({ count: 0.5 });

    // Same week as current: archived sphere disappears and shared task goes wholly to "дом".
    const now = balanceShares(MON, SUN, data({ tasks, today: WED }));
    expect(shareOf(now, "старая")).toBeUndefined();
    expect(shareOf(now, "дом")).toMatchObject({ count: 1 });
    expect(shareOf(now, NO_SPHERE)).toMatchObject({ count: 1 });
  });

  test("empty when period has no activity; ignores outside dates", () => {
    const d = data({ tasks: [task({ date: "2026-11-30" })] });
    expect(balanceShares(MON, SUN, d)).toEqual([]);
  });
});

describe("rhythm", () => {
  test("count of distinct active days in period", () => {
    const d = data({
      tasks: [task({ date: MON }), task({ date: MON }), task({ date: WED }), task({ date: SUN })],
    });
    expect(balanceRhythm("здоровье", MON, SUN, d)).toBe(3);
    expect(balanceRhythm("здоровье", TUE, SUN, d)).toBe(2);
  });
});

describe("grown sphere", () => {
  test("highest active-day gain versus previous week", () => {
    const d = data({
      tasks: [
        // "здоровье": last week 2 days, this week 3 → +1
        task({ date: "2026-11-30" }),
        task({ date: "2026-12-01" }),
        task({ date: MON }),
        task({ date: TUE }),
        task({ date: WED }),
        // "дом": last week 0, this week 2 → +2
        task({ sphereIds: ["дом"], date: MON }),
        task({ sphereIds: ["дом"], date: TUE }),
      ],
    });
    expect(balanceGrown(MON, d)).toBe("дом");
    // Any day in the same week resolves to the Monday-start week.
    expect(balanceGrown(SUN, d)).toBe("дом");
  });

  test("tie on day gain breaks by minute gain", () => {
    const h = task({ status: "open", sphereIds: ["здоровье"] });
    const w = task({ status: "open", sphereIds: ["работа"] });
    const d = data({
      tasks: [h, w],
      timeEntries: [
        // both +1 active day; "здоровье" +20 min, "работа" +100
        time(h.id, MON, 20),
        time(w.id, MON, 100),
      ],
    });
    expect(balanceGrown(MON, d)).toBe("работа");
  });

  test("when none grew, picks sphere with most active days", () => {
    const d = data({
      tasks: [
        task({ date: "2026-11-30" }),
        task({ date: "2026-12-01" }),
        task({ date: MON }),
        task({ date: TUE }),
        task({ sphereIds: ["дом"], date: "2026-11-30" }),
        task({ sphereIds: ["дом"], date: MON }),
      ],
    });
    // "здоровье" 2 → 2, "дом" 1 → 1: neither gained.
    expect(balanceGrown(MON, d)).toBe("здоровье");
  });

  test("archived sphere never wins center slot; no activity returns null", () => {
    const d = data({ tasks: [task({ sphereIds: ["старая"], date: MON })] });
    expect(balanceGrown(MON, d)).toBeNull();
    expect(balanceGrown(MON, data())).toBeNull();
  });
});

describe("invested minutes by day (sphere screen, #5)", () => {
  test("minutes of sphere tasks and timed habits; multi-sphere task gives full minutes to each", () => {
    const a = task({ id: "a", status: "open", date: null });
    const both = task({ id: "both", status: "open", sphereIds: ["здоровье", "дом"] });
    const other = task({ id: "other", status: "open", sphereIds: ["работа"] });
    const zen = habit("дзен", { kind: "time", goal: 30 });
    const d = data({
      tasks: [a, both, other],
      timeEntries: [
        time("a", MON, 10),
        time("a", TUE, 5),
        time("both", TUE, 20),
        time("other", TUE, 40),
      ],
      habits: [zen],
      habitMarks: [mark("дзен", WED, 25)],
    });
    const health = balanceMinutesByDay("здоровье", MON, SUN, d);
    expect([...health].sort()).toEqual([
      [MON, 10],
      [TUE, 25],
      [WED, 25],
    ]);
    expect(balanceMinutesByDay("дом", MON, SUN, d).get(TUE)).toBe(20);
    expect(balanceMinutesByDay("здоровье", TUE, TUE, d).size).toBe(1);
  });

  test("habit excluded from balance (#151) contributes zero minutes", () => {
    const pills = habit("таблетки", { kind: "time", goal: 5, inBalance: false });
    const d = data({ habits: [pills], habitMarks: [mark("таблетки", MON, 5)] });
    expect(balanceMinutesByDay("здоровье", MON, SUN, d).size).toBe(0);
  });
});
