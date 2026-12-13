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

// Всё выдуманное. Неделя 2026-12-07 (пн) … 2026-12-13 (вс), прошлая — 2026-11-30 … 2026-12-06.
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

describe("активный день", () => {
  test("сделано дело сферы — день активен, у другой сферы — нет", () => {
    const d = data({ tasks: [task()] });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(true);
    expect(balanceActiveDay("здоровье", TUE, d)).toBe(false);
    expect(balanceActiveDay("дом", MON, d)).toBe(false);
  });

  test("15 минут на дела сферы без сделанного — активен; 10 минут — нет", () => {
    const open = task({ status: "open" });
    const d = data({
      tasks: [open],
      timeEntries: [time(open.id, MON, 15), time(open.id, TUE, 10)],
    });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(true);
    expect(balanceActiveDay("здоровье", TUE, d)).toBe(false);
  });

  test("минуты за день складываются по делам сферы: 10 + 5 — уже активен", () => {
    const a = task({ status: "open" });
    const b = task({ status: "open" });
    const d = data({ tasks: [a, b], timeEntries: [time(a.id, MON, 10), time(b.id, MON, 5)] });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(true);
  });

  test("минуты считаются по дню записи, а не по дню дела", () => {
    const moved = task({ status: "open", date: WED });
    const d = data({ tasks: [moved], timeEntries: [time(moved.id, MON, 30)] });
    expect(balanceActiveDays("здоровье", MON, SUN, d)).toEqual([MON]);
  });

  test("удалённое дело, удалённая запись времени и отменённое дело не засчитываются", () => {
    const gone = task({ deletedAt: new Date("2026-12-08T10:00:00Z") });
    const cancelled = task({ status: "cancelled" });
    const open = task({ status: "open" });
    const d = data({
      tasks: [gone, cancelled, open],
      timeEntries: [time(gone.id, TUE, 60), { ...time(open.id, WED, 60), deletedAt: "2026-12-09" }],
    });
    expect(balanceActiveDays("здоровье", MON, SUN, d)).toEqual([]);
  });

  test("отмеченная привычка делает день активным, пустая отметка — нет", () => {
    const d = data({
      habits: [habit("вода")],
      habitMarks: [mark("вода", MON, 1), mark("вода", TUE, 0)],
    });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(true);
    expect(balanceActiveDay("здоровье", TUE, d)).toBe(false);
  });

  test("привычка с inBalance: false не делает день активным", () => {
    const d = data({
      habits: [habit("вода", { inBalance: false })],
      habitMarks: [mark("вода", MON, 3)],
    });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(false);
  });

  test("отметка в день не по расписанию привычки не засчитывается (habitOnDay)", () => {
    // Только по вторникам (1).
    const d = data({
      habits: [habit("бег", { weekdays: [1] })],
      habitMarks: [mark("бег", MON, 1)],
    });
    expect(balanceActiveDay("здоровье", MON, d)).toBe(false);
  });

  test("дело без даты засчитывается в день отметки; до 4:00 — ещё вчера", () => {
    // 2026-12-09 01:30 по Хельсинки (UTC+2) — это ещё вторник.
    const late = task({ date: null, doneAt: "2026-12-08T23:30:00Z" });
    expect(taskDoneDay(late)).toBe(TUE);
    expect(balanceActiveDays("здоровье", MON, SUN, data({ tasks: [late] }))).toEqual([TUE]);
  });
});

describe("дело с повтором (#337)", () => {
  const daily = { unit: "day", every: 1 };
  test("каждый сделанный раз — свой день, даже без минут и при открытой серии", () => {
    const week = [MON, TUE, WED, "2026-12-10", "2026-12-11", "2026-12-12", SUN];
    const t = task({ status: "open", date: MON, repeat: daily, repeatDone: week });
    expect(taskDoneDays(t)).toEqual(week);
    expect(balanceActiveDays("здоровье", MON, SUN, data({ tasks: [t] }))).toEqual(week);
  });
  test("статус «сделано» у серии не добавляет лишний день начала", () => {
    const t = task({ status: "done", date: MON, repeat: daily, repeatDone: [WED] });
    expect(balanceActiveDays("здоровье", MON, SUN, data({ tasks: [t] }))).toEqual([WED]);
  });
  test("в доли каждый раз идёт штукой", () => {
    const t = task({ status: "open", date: MON, repeat: daily, repeatDone: [MON, TUE] });
    expect(balanceShares(MON, SUN, data({ tasks: [t] }))[0]?.count).toBe(2);
  });
  test("удалённое дело с повтором не считается", () => {
    const t = task({ date: MON, repeat: daily, repeatDone: [MON], deletedAt: "2026-12-10" });
    expect(taskDoneDays(t)).toEqual([]);
  });
});

describe("привычки «бросить»", () => {
  test("по умолчанию не учитываются ни в днях, ни в долях", () => {
    const quit = habit("сладкое", { kind: "yesno", dir: "quit", goal: 1 });
    expect(habitInBalance(quit)).toBe(false);
    const d = data({ habits: [quit] });
    expect(balanceRhythm("здоровье", MON, SUN, d)).toBe(0);
    expect(balanceShares(MON, SUN, d)).toEqual([]);
  });

  test("с явным inBalance: true — засчитан каждый прошедший день без срыва", () => {
    const quit = habit("сладкое", { kind: "yesno", dir: "quit", goal: 1, inBalance: true });
    expect(habitInBalance(quit)).toBe(true);
    const d = data({ habits: [quit], habitMarks: [mark("сладкое", TUE, 1, true)], today: WED });
    // пн и ср чистые, вт — срыв, чт…вс ещё не наступили.
    expect(balanceActiveDays("здоровье", MON, SUN, d)).toEqual([MON, WED]);
  });

  test("«создать» учитывается без поля inBalance — оно появится в #151", () => {
    expect(habitInBalance(habit("вода"))).toBe(true);
    expect(habitInBalance(habit("вода", { inBalance: null }))).toBe(true);
  });
});

describe("доли", () => {
  test("дело в двух сферах — пополам в долях, обеим в ритме", () => {
    const both = task({ sphereIds: ["здоровье", "дом"] });
    const d = data({ tasks: [both], timeEntries: [time(both.id, MON, 60)] });
    const rows = balanceShares(MON, SUN, d);
    expect(shareOf(rows, "здоровье")).toMatchObject({ time: 30, count: 0.5, share: 50 });
    expect(shareOf(rows, "дом")).toMatchObject({ time: 30, count: 0.5, share: 50 });
    expect(balanceRhythm("здоровье", MON, SUN, d)).toBe(1);
    expect(balanceRhythm("дом", MON, SUN, d)).toBe(1);
  });

  test("доля — среднее из доли времени и доли штук; в сумме 100", () => {
    const a = task({ sphereIds: ["здоровье"] });
    const b = task({ sphereIds: ["дом"], date: TUE });
    const c = task({ sphereIds: ["дом"], date: WED });
    const d = data({ tasks: [a, b, c], timeEntries: [time(a.id, MON, 90), time(b.id, TUE, 30)] });
    const rows = balanceShares(MON, SUN, d);
    // здоровье: время 90/120 = 75 %, штуки 1/3 ≈ 33 % → 54 %; дом: 25 % и 67 % → 46 %.
    expect(shareOf(rows, "здоровье")).toMatchObject({ time: 90, count: 1, share: 54 });
    expect(shareOf(rows, "дом")).toMatchObject({ time: 30, count: 2, share: 46 });
    expect(sum(rows)).toBe(100);
  });

  test("три равные сферы — 34 + 33 + 33, ровно 100", () => {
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

  test("дела без сферы — строка none, в конце; сферы проекта не берутся", () => {
    // Дело из проекта без своих сфер — без сферы, даже если у проекта сферы есть.
    const loose = task({ sphereIds: [] });
    const rows = balanceShares(MON, SUN, data({ tasks: [loose, task(), task()] }));
    expect(rows.map((r) => r.id)).toEqual(["здоровье", NO_SPHERE]);
    expect(shareOf(rows, NO_SPHERE)).toMatchObject({ count: 1, share: 33 });
  });

  test("привычка с inBalance: false не входит в доли", () => {
    const d = data({
      tasks: [task({ sphereIds: ["дом"] })],
      habits: [habit("вода", { inBalance: false })],
      habitMarks: [mark("вода", MON, 3)],
    });
    expect(balanceShares(MON, SUN, d).map((r) => r.id)).toEqual(["дом"]);
  });

  test("привычка на количество — одна штука в день; «по времени» — минуты и штука", () => {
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

  test("архивная сфера: в прошлом периоде — своей строкой, в текущем — её нет", () => {
    const old = task({ sphereIds: ["старая"] });
    const shared = task({ sphereIds: ["старая", "дом"] });
    const tasks = [old, shared];

    const past = balanceShares(MON, SUN, data({ tasks }));
    expect(shareOf(past, "старая")).toMatchObject({ count: 1.5, archived: true });
    expect(shareOf(past, "дом")).toMatchObject({ count: 0.5 });

    // Та же неделя, но она текущая: архивной сферы нет, общее дело целиком у «дома».
    const now = balanceShares(MON, SUN, data({ tasks, today: WED }));
    expect(shareOf(now, "старая")).toBeUndefined();
    expect(shareOf(now, "дом")).toMatchObject({ count: 1 });
    expect(shareOf(now, NO_SPHERE)).toMatchObject({ count: 1 });
  });

  test("за период без активности — пусто; вне периода не считается", () => {
    const d = data({ tasks: [task({ date: "2026-11-30" })] });
    expect(balanceShares(MON, SUN, d)).toEqual([]);
  });
});

describe("ритм", () => {
  test("число разных активных дней за период", () => {
    const d = data({
      tasks: [task({ date: MON }), task({ date: MON }), task({ date: WED }), task({ date: SUN })],
    });
    expect(balanceRhythm("здоровье", MON, SUN, d)).toBe(3);
    expect(balanceRhythm("здоровье", TUE, SUN, d)).toBe(2);
  });
});

describe("которая подросла", () => {
  test("больше всего прибавила активных дней против прошлой недели", () => {
    const d = data({
      tasks: [
        // здоровье: прошлая неделя 2 дня, эта 3 → +1
        task({ date: "2026-11-30" }),
        task({ date: "2026-12-01" }),
        task({ date: MON }),
        task({ date: TUE }),
        task({ date: WED }),
        // дом: прошлая 0, эта 2 → +2
        task({ sphereIds: ["дом"], date: MON }),
        task({ sphereIds: ["дом"], date: TUE }),
      ],
    });
    expect(balanceGrown(MON, d)).toBe("дом");
    // Любой день недели — та же неделя (неделя с понедельника).
    expect(balanceGrown(SUN, d)).toBe("дом");
  });

  test("при равенстве дней — где больше прибавилось минут", () => {
    const h = task({ status: "open", sphereIds: ["здоровье"] });
    const w = task({ status: "open", sphereIds: ["работа"] });
    const d = data({
      tasks: [h, w],
      timeEntries: [
        // оба +1 активный день; здоровье +20 минут, работа +100
        time(h.id, MON, 20),
        time(w.id, MON, 100),
      ],
    });
    expect(balanceGrown(MON, d)).toBe("работа");
  });

  test("никто не подрос — у кого больше активных дней", () => {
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
    // здоровье 2 → 2, дом 1 → 1: прибавки нет ни у кого.
    expect(balanceGrown(MON, d)).toBe("здоровье");
  });

  test("архивная сфера в центр не встаёт; нет активности — null", () => {
    const d = data({ tasks: [task({ sphereIds: ["старая"], date: MON })] });
    expect(balanceGrown(MON, d)).toBeNull();
    expect(balanceGrown(MON, data())).toBeNull();
  });
});

describe("вложенные минуты по дням (экран сферы, #5)", () => {
  test("минуты дел сферы и привычек «по времени», дело в двух сферах — каждой целиком", () => {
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

  test("выключенная из баланса привычка (#151) минут не даёт", () => {
    const pills = habit("таблетки", { kind: "time", goal: 5, inBalance: false });
    const d = data({ habits: [pills], habitMarks: [mark("таблетки", MON, 5)] });
    expect(balanceMinutesByDay("здоровье", MON, SUN, d).size).toBe(0);
  });
});
