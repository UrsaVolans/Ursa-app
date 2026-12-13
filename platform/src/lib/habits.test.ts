import { describe, expect, test } from "bun:test";
import {
  addStep,
  habitArchiveFields,
  habitStartToSave,
  habitArchivedText,
  habitCell,
  habitCellDone,
  habitCellMap,
  habitCount,
  habitDaysText,
  habitGoalText,
  habitListGroups,
  habitPlanText,
  habitDayPercent,
  habitDone,
  habitMarkId,
  habitMonthPeriod,
  habitMonths,
  habitOnDay,
  habitPeriod,
  habitSlip,
  habitStep,
  habitStreak,
  habitValue,
  habitWeek,
  habitWeekPeriod,
  heatPercent,
  heatYearWeeks,
  liveHabits,
  markPatch,
  monthDays,
  nextHabitColor,
  nextMonth,
  periodText,
  projectHabits,
  streakText,
  type HabitMarkRecord,
  type HabitRecord,
} from "./habits";
import { dayLabelShort, fmtNum } from "./format";
import { SPHERE_COLORS } from "./spheres";

const day = "2026-12-07"; // пн
const stamp = "2026-11-01T09:00:00.000Z";

const H = (id: string, title: string, extra: Partial<HabitRecord> = {}): HabitRecord => ({
  id,
  title,
  kind: "yesno",
  dir: "build",
  goal: 1,
  unit: "",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  dayPart: "any",
  color: "#7B5CFA",
  sphereIds: [],
  projectId: null,
  archived: false,
  order: 1,
  createdAt: stamp,
  updatedAt: stamp,
  ...extra,
});

const marks = (list: HabitMarkRecord[]) => new Map(list.map((m) => [m.id, m]));

describe("привычки: шаг и отметка", () => {
  test("шаг по умолчанию и addStep", () => {
    expect(habitStep({ kind: "time", step: null })).toBe(15);
    expect(habitStep({ kind: "count", step: null })).toBe(1);
    expect(habitStep({ kind: "amount", step: null })).toBe(0);
    expect(habitStep({ kind: "time", step: 10 })).toBe(10);
    expect(addStep(15, -15)).toBe(0);
    expect(addStep(0.1, 0.2)).toBe(0.3);
  });

  test("markPatch: срыв только сверх цели у «бросить»", () => {
    expect(markPatch({ dir: "build", goal: 3 }, 5)).toEqual({ value: 5, slip: false });
    expect(markPatch({ dir: "quit", goal: 3 }, 3)).toEqual({ value: 3, slip: false });
    expect(markPatch({ dir: "quit", goal: 3 }, 4)).toEqual({ value: 4, slip: true });
  });
});

describe("привычки: срок и дни недели", () => {
  test("habitOnDay: start/end и weekdays", () => {
    const a = H("a", "A", { startDate: "2026-11-10", weekdays: [] });
    expect(habitOnDay(a, "2026-11-09")).toBe(false);
    expect(habitOnDay(a, "2026-11-10")).toBe(true);
    const b = H("b", "B", {
      startDate: "2026-11-10",
      archived: true,
      endDate: "2026-11-20",
      weekdays: [],
    });
    expect(habitOnDay(b, "2026-11-15")).toBe(true);
    expect(habitOnDay(b, "2026-11-20")).toBe(true);
    expect(habitOnDay(b, "2026-11-21")).toBe(false);
    const old = H("old", "Old", {
      createdAt: "2026-11-10T12:00:00",
      weekdays: [],
      startDate: null,
    });
    expect(habitOnDay(old, "2026-11-09")).toBe(false);
    expect(habitOnDay(old, "2026-11-10")).toBe(true);
    const mon = H("mon", "Mon", { weekdays: [0] });
    expect(habitOnDay(mon, "2026-12-07")).toBe(true); // пн
    expect(habitOnDay(mon, "2026-12-08")).toBe(false); // вт
  });

  test("habitWeek начинается с понедельника", () => {
    expect(habitWeek("2026-12-10")[0]).toBe("2026-12-07");
    expect(habitWeek("2026-12-10")).toHaveLength(7);
  });
});

describe("привычки: счётчик и прогресс", () => {
  test("подписи счётчика", () => {
    const m = marks([
      { id: habitMarkId("t", day), habitId: "t", day, value: 15 },
      { id: habitMarkId("q", day), habitId: "q", day, value: 1, slip: true },
    ]);
    expect(habitCount(H("y", "Y"), day, m)).toBe("не сделано");
    expect(habitCount(H("t", "T", { kind: "time", goal: 30 }), day, m)).toBe("15м из 30м");
    expect(
      habitCount(H("a", "A", { kind: "amount", goal: 10000, unit: "шагов" }), day, m).replace(
        /\u00a0/g,
        " ",
      ),
    ).toBe("0 из 10 000 шагов");
    expect(habitCount(H("q", "Q", { dir: "quit" }), day, m)).toBe("срыв");
    expect(habitCount(H("q2", "Q2", { dir: "quit" }), day, m)).toBe("чисто");
  });

  test("done / slip / percent", () => {
    const h = H("c", "C", { kind: "count", goal: 3 });
    const m = marks([{ id: habitMarkId("c", day), habitId: "c", day, value: 3 }]);
    expect(habitDone(h, day, m)).toBe(true);
    expect(habitValue(m, "c", day)).toBe(3);
    expect(habitDayPercent(h, day, m, day)).toBe(100);
    const quit = H("q", "Q", { dir: "quit", kind: "count", goal: 2 });
    const slipM = marks([{ id: habitMarkId("q", day), habitId: "q", day, value: 3, slip: true }]);
    expect(habitSlip(slipM, "q", day)).toBe(true);
    expect(habitDone(quit, day, slipM)).toBe(false);
    expect(habitDayPercent(quit, day, slipM, day)).toBe(100);
  });
});

describe("привычки: список и цвет", () => {
  test("liveHabits сортирует и прячет удалённые", () => {
    const list = liveHabits([
      H("b", "B", { order: 2 }),
      H("gone", "G", { deletedAt: stamp, order: 0 }),
      H("a", "A", { order: 1 }),
    ]);
    expect(list.map((h) => h.id)).toEqual(["a", "b"]);
  });

  test("nextHabitColor и projectHabits", () => {
    expect(nextHabitColor([])).toBe(SPHERE_COLORS[0]);
    const used = [H("1", "1", { color: SPHERE_COLORS[0] })];
    expect(nextHabitColor(used)).toBe(SPHERE_COLORS[1]);
    const habits = [
      H("p1", "P1", { projectId: "proj", order: 2 }),
      H("p2", "P2", { projectId: "proj", archived: true, order: 1 }),
      H("x", "X", { projectId: "other" }),
    ];
    expect(projectHabits(habits, "proj").map((h) => h.id)).toEqual(["p1"]);
    expect(projectHabits(habits, "proj", { includeArchived: true }).map((h) => h.id)).toEqual([
      "p2",
      "p1",
    ]);
  });
});

describe("привычки: архив и «Все привычки» (11.3)", () => {
  test("habitArchiveFields: в архив — по сегодня, не раньше старта", () => {
    const h = H("a", "A");
    expect(habitArchiveFields(h, true, "2026-11-20", day)).toEqual({
      archived: true,
      endDate: day,
    });
    // Старт в будущем: конец — день старта, чтобы привычка не «закончилась» раньше начала.
    expect(habitArchiveFields(h, true, "2026-12-20", day)).toEqual({
      archived: true,
      endDate: "2026-12-20",
    });
    // Новая привычка (без записи) в архив не идёт из шторки, но функция это переживает.
    expect(habitArchiveFields(null, true, null, day)).toEqual({ archived: true, endDate: day });
  });

  test("habitArchiveFields: уже архивная хранит свой последний день", () => {
    const h = H("a", "A", { archived: true, endDate: "2026-12-01" });
    expect(habitArchiveFields(h, true, "2026-11-01", day)).toEqual({
      archived: true,
      endDate: "2026-12-01",
    });
    // Старая запись без endDate — конец по дню последней правки.
    const old = H("o", "O", { archived: true, endDate: null, updatedAt: "2026-12-03T10:00:00Z" });
    expect(habitArchiveFields(old, true, null, day).endDate).toBe("2026-12-03");
  });

  test("habitArchiveFields: «Вернуть» — как выключить «В архив» в шторке", () => {
    const h = H("a", "A", { archived: true, endDate: "2026-12-01" });
    const back = habitArchiveFields(h, false, h.startDate, day);
    expect(back).toEqual({ archived: false, endDate: null });
    // После возврата привычка снова видна и после бывшего последнего дня.
    const restored = { ...h, ...back };
    expect(habitOnDay(h, "2026-12-08")).toBe(false);
    expect(habitOnDay(restored, "2026-12-08")).toBe(true);
  });

  test("habitListGroups: активные по порядку, архив — свежие сверху, удалённых нет", () => {
    const groups = habitListGroups([
      H("b", "B", { order: 2 }),
      H("old", "Old", { archived: true, endDate: "2026-10-01", order: 1 }),
      H("a", "A", { order: 1 }),
      H("gone", "Gone", { deletedAt: stamp }),
      H("new", "New", { archived: true, endDate: "2026-12-05", order: 5 }),
    ]);
    expect(groups.active.map((h) => h.id)).toEqual(["a", "b"]);
    expect(groups.archived.map((h) => h.id)).toEqual(["new", "old"]);
  });

  test("habitDaysText", () => {
    expect(habitDaysText([0, 1, 2, 3, 4, 5, 6])).toBe("каждый день");
    expect(habitDaysText([])).toBe("каждый день");
    expect(habitDaysText(null)).toBe("каждый день");
    expect(habitDaysText([4, 3, 2, 1, 0])).toBe("по будням");
    expect(habitDaysText([6, 5])).toBe("по выходным");
    expect(habitDaysText([0, 2, 4])).toBe("пн, ср, пт");
  });

  test("habitGoalText и habitPlanText", () => {
    expect(habitGoalText({ kind: "yesno", dir: "build", goal: 1 })).toBe("");
    expect(habitGoalText({ kind: "count", dir: "build", goal: 1 })).toBe("1 раз");
    expect(habitGoalText({ kind: "count", dir: "build", goal: 3 })).toBe("3 раза");
    expect(habitGoalText({ kind: "count", dir: "build", goal: 8 })).toBe("8 раз");
    expect(habitGoalText({ kind: "count", dir: "quit", goal: 1 })).toBe("не больше 1 раза");
    expect(habitGoalText({ kind: "count", dir: "quit", goal: 3 })).toBe("не больше 3 раз");
    expect(habitGoalText({ kind: "time", dir: "build", goal: 90 })).toBe("1ч 30м");
    expect(habitGoalText({ kind: "amount", dir: "build", goal: 10000, unit: "шагов" })).toBe(
      fmtNum(10000) + " шагов",
    );

    expect(habitPlanText(H("w", "W", { kind: "count", goal: 8 }))).toBe("8 раз · каждый день");
    expect(habitPlanText(H("y", "Y"))).toBe("Каждый день");
    expect(habitPlanText(H("q", "Q", { dir: "quit", weekdays: [0, 1, 2, 3, 4] }))).toBe(
      "Бросить · по будням",
    );
    expect(habitPlanText(H("qc", "QC", { dir: "quit", kind: "count", goal: 2 }))).toBe(
      "Не больше 2 раз · каждый день",
    );
  });

  test("habitArchivedText", () => {
    const h = H("a", "A", { archived: true, endDate: "2026-12-05" });
    expect(habitArchivedText(h)).toBe(`Закончена ${dayLabelShort("2026-12-05")}`);
    expect(habitArchivedText(H("b", "B"))).toBe("В архиве");
  });
});

// ── 11.4: страница привычки ──

const mk = (habitId: string, d: string, value = 1, slip = false): HabitMarkRecord => ({
  id: habitMarkId(habitId, d),
  habitId,
  day: d,
  value,
  slip,
});

describe("привычки: клетки тепловой карты", () => {
  const now = "2026-12-10"; // чт

  test("доля цели, будущее и дни не по расписанию", () => {
    const h = H("c", "C", { kind: "count", goal: 4, startDate: "2026-12-01", weekdays: [0, 2] });
    const m = marks([mk("c", "2026-12-07", 1), mk("c", "2026-12-09", 4)]);
    expect(habitCell(h, "2026-12-07", m, now)).toEqual({ state: "fill", share: 0.25 }); // пн
    expect(habitCell(h, "2026-12-09", m, now)).toEqual({ state: "fill", share: 1 }); // ср
    expect(habitCell(h, "2026-12-08", m, now).state).toBe("off"); // вт — не по расписанию
    expect(habitCell(h, "2026-11-30", m, now).state).toBe("off"); // до старта
    expect(habitCell(h, "2026-12-14", m, now).state).toBe("future");
    expect(habitCellDone(habitCell(h, "2026-12-09", m, now))).toBe(true);
    expect(habitCellDone(habitCell(h, "2026-12-07", m, now))).toBe(false);
  });

  test("перебор цели не больше 1; массив и словарь отметок дают одно и то же", () => {
    const h = H("t", "T", { kind: "time", goal: 30, startDate: "2026-12-01" });
    const list = [mk("t", "2026-12-08", 45)];
    expect(habitCell(h, "2026-12-08", list, now)).toEqual({ state: "fill", share: 1 });
    expect(habitCell(h, "2026-12-08", marks(list), now)).toEqual({ state: "fill", share: 1 });
  });

  test("«бросить»: срыв, чистый прошлый день и сегодня", () => {
    const q = H("q", "Q", { dir: "quit", startDate: "2026-12-01" });
    const m = marks([mk("q", "2026-12-08", 1, true)]);
    expect(habitCell(q, "2026-12-08", m, now)).toEqual({ state: "slip", share: 0 });
    expect(habitCell(q, "2026-12-09", m, now)).toEqual({ state: "fill", share: 1 });
    expect(habitCell(q, now, m, now)).toEqual({ state: "fill", share: 0 });
    // «бросить» со счётом: в пределах лимита — чисто, сверх — срыв
    const qc = H("qc", "QC", { dir: "quit", kind: "count", goal: 2, startDate: "2026-12-01" });
    const mc = marks([mk("qc", "2026-12-08", 2), mk("qc", "2026-12-09", 3, true)]);
    expect(habitCell(qc, "2026-12-08", mc, now).state).toBe("fill");
    expect(habitCell(qc, "2026-12-09", mc, now).state).toBe("slip");
  });

  test("клетки для многих дней — как по одной", () => {
    const h = H("c", "C", { kind: "count", goal: 2, startDate: "2026-12-07" });
    const list = [mk("c", "2026-12-07", 1), mk("c", "2026-12-08", 2)];
    const days = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-11"];
    const map = habitCellMap(h, days, list, now);
    for (const d of days) expect(map.get(d)).toEqual(habitCell(h, d, list, now));
    expect(map.get("2026-12-07")).toEqual({ state: "fill", share: 0.5 });
  });

  test("архивная привычка: после конца — нейтрально", () => {
    const h = H("a", "A", { startDate: "2026-12-01", archived: true, endDate: "2026-12-05" });
    expect(habitCell(h, "2026-12-05", [], now).state).toBe("fill");
    expect(habitCell(h, "2026-12-06", [], now).state).toBe("off");
  });

  test("заливка в процентах", () => {
    expect(heatPercent({ state: "off", share: 0 })).toBe(0);
    expect(heatPercent({ state: "slip", share: 0 })).toBe(0);
    expect(heatPercent({ state: "future", share: 0 })).toBe(0);
    expect(heatPercent({ state: "fill", share: 0 })).toBe(0);
    expect(heatPercent({ state: "fill", share: 0.5 })).toBe(50);
    expect(heatPercent({ state: "fill", share: 0.01 })).toBe(26);
    expect(heatPercent({ state: "fill", share: 1 })).toBe(100);
  });
});

describe("привычки: серия", () => {
  const now = "2026-12-10"; // чт

  test("текущая и лучшая; сегодня без отметки серию не рвёт", () => {
    const h = H("y", "Y", { startDate: "2026-11-30" });
    const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05"];
    days.push("2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09");
    const m = marks(days.map((d) => mk("y", d)));
    // 30.11–2.12 (3), пропуск 3.12, потом 4.12–9.12 (6); сегодня ещё не отмечено
    expect(habitStreak(h, m, now)).toEqual({ current: 6, best: 6 });
    const withToday = marks([...m.values(), mk("y", now)]);
    expect(habitStreak(h, withToday, now)).toEqual({ current: 7, best: 7 });
  });

  test("пропуск вчера обнуляет текущую, рекорд остаётся", () => {
    const h = H("y", "Y", { startDate: "2026-12-01" });
    const m = marks(
      ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-08"].map((d) => mk("y", d)),
    );
    expect(habitStreak(h, m, now)).toEqual({ current: 0, best: 3 });
  });

  test("дни не по расписанию серию не рвут", () => {
    // пн, ср, пт: 30.11, 2.12, 4.12, 7.12, 9.12 — все отмечены
    const h = H("w", "W", { startDate: "2026-11-30", weekdays: [0, 2, 4] });
    const m = marks(
      ["2026-11-30", "2026-12-02", "2026-12-04", "2026-12-07", "2026-12-09"].map((d) => mk("w", d)),
    );
    expect(habitStreak(h, m, now)).toEqual({ current: 5, best: 5 });
  });

  test("неполная цель дня не засчитывается", () => {
    const h = H("c", "C", { kind: "count", goal: 3, startDate: "2026-12-08" });
    const m = marks([mk("c", "2026-12-08", 3), mk("c", "2026-12-09", 2)]);
    expect(habitStreak(h, m, now)).toEqual({ current: 0, best: 1 });
  });

  test("«бросить»: дни без срыва, срыв обнуляет, сегодня — ещё не прожит", () => {
    const q = H("q", "Q", { dir: "quit", startDate: "2026-12-01" });
    expect(habitStreak(q, [], now)).toEqual({ current: 9, best: 9 });
    const slip = marks([mk("q", "2026-12-05", 1, true)]);
    expect(habitStreak(q, slip, now)).toEqual({ current: 4, best: 4 });
    const slipToday = marks([mk("q", now, 1, true)]);
    expect(habitStreak(q, slipToday, now)).toEqual({ current: 0, best: 9 });
  });

  test("срок привычки: до старта и после архива не считается", () => {
    const later = H("l", "L", { startDate: "2026-12-12" });
    expect(habitStreak(later, [], now)).toEqual({ current: 0, best: 0 });
    const arch = H("a", "A", {
      dir: "quit",
      startDate: "2026-12-01",
      archived: true,
      endDate: "2026-12-03",
    });
    expect(habitStreak(arch, [], now)).toEqual({ current: 3, best: 3 });
  });

  test("подписи", () => {
    expect(streakText({ current: 12, best: 31 }, "build")).toBe("12 дней подряд · рекорд 31");
    expect(streakText({ current: 1, best: 1 }, "build")).toBe("1 день подряд · рекорд 1");
    expect(streakText({ current: 3, best: 8 }, "quit")).toBe("3 дня без срыва · рекорд 8");
    expect(periodText({ done: 5, total: 7 })).toBe("5 из 7 дней");
    expect(periodText({ done: 20, total: 31 })).toBe("20 из 31 дня");
    expect(periodText({ done: 1, total: 3 })).toBe("1 из 3 дней");
  });
});

describe("привычки: N из M дней", () => {
  const now = "2026-12-10"; // чт

  test("неделя: все дни недели по расписанию, будущие тоже в M", () => {
    const h = H("y", "Y", { startDate: "2026-11-01" });
    const m = marks(["2026-12-07", "2026-12-08", "2026-12-10"].map((d) => mk("y", d)));
    expect(habitWeekPeriod(h, m, now)).toEqual({ done: 3, total: 7 });
  });

  test("неделя: только дни по расписанию и в сроке привычки", () => {
    const h = H("w", "W", { startDate: "2026-12-09", weekdays: [0, 2, 4, 6] });
    // пн 7.12 — до старта; ср 9.12, пт 11.12, вс 13.12 — в M
    const m = marks([mk("w", "2026-12-09")]);
    expect(habitWeekPeriod(h, m, now)).toEqual({ done: 1, total: 3 });
  });

  test("месяц и произвольный период; «бросить»", () => {
    const h = H("y", "Y", { startDate: "2026-11-01" });
    const m = marks(["2026-12-01", "2026-12-02", "2026-11-30"].map((d) => mk("y", d)));
    expect(habitMonthPeriod(h, m, now)).toEqual({ done: 2, total: 31 });
    expect(habitPeriod(h, "2026-11-30", "2026-12-02", m, now)).toEqual({ done: 3, total: 3 });
    const q = H("q", "Q", { dir: "quit", startDate: "2026-12-01" });
    const qm = marks([mk("q", "2026-12-03", 1, true)]);
    // прожито 1–9 декабря, срыв 3-го: 8 чистых; сегодня и будущее — в M, но не в N
    expect(habitMonthPeriod(q, qm, now)).toEqual({ done: 8, total: 31 });
  });
});

describe("привычки: календарь тепловой карты", () => {
  test("месяцы и дни месяца", () => {
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(nextMonth("2027-01")).toBe("2027-02");
    expect(monthDays("2027-02")).toHaveLength(28);
    expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
    expect(monthDays("2026-12")[0]).toBe("2026-12-01");
  });

  test("листание: от старта до текущего месяца", () => {
    const h = H("y", "Y", { startDate: "2026-10-15" });
    expect(habitMonths(h, [], "2026-12-10")).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(habitMonths(H("n", "N", { startDate: "2026-12-03" }), [], "2026-12-10")).toEqual([
      "2026-12",
    ]);
    // старт впереди — до месяца старта
    expect(habitMonths(H("f", "F", { startDate: "2027-01-05" }), [], "2026-12-10")).toEqual([
      "2026-12",
      "2027-01",
    ]);
  });

  test("год: 53 недели, последняя — текущая, все с понедельника", () => {
    const weeks = heatYearWeeks("2026-12-10");
    expect(weeks).toHaveLength(53);
    expect(weeks.at(-1)).toBe("2026-12-07");
    expect(weeks[0]).toBe("2025-12-08");
  });
});

describe("день старта при сохранении (#305)", () => {
  const old = { id: "h1", startDate: null, createdAt: new Date("2026-12-05T10:00:00Z") };
  const marks = [
    { id: "m1", habitId: "h1", day: "2026-12-03", value: 1, slip: false, deletedAt: null },
    { id: "m2", habitId: "h2", day: "2026-11-01", value: 1, slip: false, deletedAt: null },
  ];
  test("без дня старта — самая ранняя отметка или день создания, а не сегодня", () => {
    expect(habitStartToSave(old, marks, "2026-12-13")).toBe("2026-12-03");
    expect(habitStartToSave(old, [], "2026-12-13")).toBe("2026-12-05");
  });
  test("свой день старта остаётся", () => {
    expect(habitStartToSave({ ...old, startDate: "2026-12-01" }, marks, "2026-12-13")).toBe(
      "2026-12-01",
    );
  });
  test("новая привычка — день создания в шторке", () => {
    expect(habitStartToSave(null, marks, "2026-12-13")).toBe("2026-12-13");
  });
});
